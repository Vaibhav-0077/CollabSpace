import { useEffect, useRef, useCallback, useState } from 'react';
import { 
  Canvas, 
  Rect, 
  Circle, 
  Polygon, 
  IText,
  Textbox, 
  Group, 
  ActiveSelection,
  Line,
  Point, 
  PencilBrush, 
  FabricObject,
  Shadow,
  type TPointerEventInfo,
  util,
  FabricImage
} from 'fabric';
import { useCanvasStore } from '../store/canvasStore';
import { socketService } from '../services/socketService';
import { nanoid } from 'nanoid';
import { handleObjectSnapping, clearGuidelines } from '../utils/snapping';
import { 
  createSmartConnector, 
  updateAttachedConnectors, 
  findNearestAnchor, 
  findHoveredShape,
  showShapeAnchorPoints,
  clearAnchorPoints,
  attachArrowHead,
  getShapeAnchors,
  syncLineSceneEndpoints,
  type AnchorType 
} from '../utils/connectors';
import { tidyUpCanvasObjects } from '../utils/tidyUp';
import { emitLocalLaserPoint } from '../components/collaboration/LaserOverlay';
import { initRoughPatch } from '../utils/roughRenderer';
import { injectTemplate, type TemplateId } from '../utils/templates';
import { createDrawioShape, type DrawioShapeId } from '../utils/shapeLibrary';
import { parseBoardJsonText, prepareImportedObjects } from '../utils/boardJson';
import {
  getOrderedSlides,
  computeFitViewport,
  drawFrameHeaderOverlay,
} from '../utils/presentation';

// Initialize Rough.js hand-drawn sketch renderers
initRoughPatch();

/**
 * Downscales large uploaded raster images (> 150 KB) before saving to DB & syncing over Socket.IO.
 */
async function compressImageDataUrl(dataUrl: string): Promise<string> {
  if (
    !dataUrl.startsWith('data:image/') ||
    dataUrl.startsWith('data:image/svg+xml') ||
    dataUrl.length < 150_000
  ) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1280;
        let targetW = img.naturalWidth || img.width;
        let targetH = img.naturalHeight || img.height;
        if (!targetW || !targetH) {
          resolve(dataUrl);
          return;
        }
        if (targetW > maxSide || targetH > maxSide) {
          const ratio = Math.min(maxSide / targetW, maxSide / targetH);
          targetW = Math.round(targetW * ratio);
          targetH = Math.round(targetH * ratio);
        }

        const offscreen = document.createElement('canvas');
        offscreen.width = targetW;
        offscreen.height = targetH;
        const ctx = offscreen.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const webpUrl = offscreen.toDataURL('image/webp', 0.84);
        const compressed = webpUrl.startsWith('data:image/webp')
          ? webpUrl
          : offscreen.toDataURL('image/jpeg', 0.84);

        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function distToSegmentSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2;
}

/** Tests whether a scene-coordinate eraser point touches an object (accurate for lines, curves, paths & shapes). */
function isPointHittingErasableObject(
  obj: any,
  point: { x: number; y: number },
  tolerance: number
): boolean {
  const bound = obj.getBoundingRect ? obj.getBoundingRect() : null;
  if (!bound) return false;
  if (
    point.x < bound.left - tolerance ||
    point.x > bound.left + bound.width + tolerance ||
    point.y < bound.top - tolerance ||
    point.y > bound.top + bound.height + tolerance
  ) {
    return false;
  }

  // 1. Connectors & straight lines: sample quadratic Bezier segments accurately
  if (obj.isConnector || obj.type === 'line') {
    const p = obj.calcLinePoints ? obj.calcLinePoints() : { x1: 0, y1: 0, x2: 0, y2: 0 };
    const mat = obj.calcTransformMatrix();
    const s1 = new Point(p.x1, p.y1).transform(mat);
    const s2 = new Point(p.x2, p.y2).transform(mat);
    const curv = obj.curvature || (obj.isCurved ? 50 : 0);
    const hitSq = (tolerance + (obj.strokeWidth || 2) / 2) ** 2;

    if (!curv) {
      return distToSegmentSq(point.x, point.y, s1.x, s1.y, s2.x, s2.y) <= hitSq;
    }

    const dx = s2.x - s1.x;
    const dy = s2.y - s1.y;
    const len = Math.hypot(dx, dy) || 1;
    const cpX = (s1.x + s2.x) / 2 + (-dy / len) * curv;
    const cpY = (s1.y + s2.y) / 2 + (dx / len) * curv;
    let prev = s1;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      const nx = u * u * s1.x + 2 * u * t * cpX + t * t * s2.x;
      const ny = u * u * s1.y + 2 * u * t * cpY + t * t * s2.y;
      if (distToSegmentSq(point.x, point.y, prev.x, prev.y, nx, ny) <= hitSq) {
        return true;
      }
      prev = new Point(nx, ny);
    }
    return false;
  }

  // 2. Freehand pencil & vector SVG paths: check exact path segments unless solidly filled
  if (obj.type === 'path' && Array.isArray(obj.path) && obj.path.length > 0) {
    const hasSolidFill = obj.fill && obj.fill !== 'transparent' && obj.fill !== '';
    if (hasSolidFill && obj.containsPoint?.(new Point(point.x, point.y))) {
      return true;
    }
    const inv = util.invertTransform(obj.calcTransformMatrix());
    const localPt = new Point(point.x, point.y).transform(inv);
    const ox = obj.pathOffset?.x || 0;
    const oy = obj.pathOffset?.y || 0;
    const lx = localPt.x + ox;
    const ly = localPt.y + oy;
    const scale = Math.max(Math.abs(obj.scaleX || 1), Math.abs(obj.scaleY || 1));
    const localTolSq = ((tolerance + (obj.strokeWidth || 2) / 2) / scale) ** 2;

    let prevX = 0;
    let prevY = 0;
    for (const seg of obj.path) {
      const cmd = seg[0];
      if (cmd === 'M' || cmd === 'L') {
        const nx = seg[1];
        const ny = seg[2];
        if (cmd === 'L' && distToSegmentSq(lx, ly, prevX, prevY, nx, ny) <= localTolSq) {
          return true;
        }
        prevX = nx;
        prevY = ny;
      } else if (cmd === 'Q' && seg.length >= 5) {
        const cx = seg[1];
        const cy = seg[2];
        const nx = seg[3];
        const ny = seg[4];
        if (
          distToSegmentSq(lx, ly, prevX, prevY, cx, cy) <= localTolSq ||
          distToSegmentSq(lx, ly, cx, cy, nx, ny) <= localTolSq
        ) {
          return true;
        }
        prevX = nx;
        prevY = ny;
      } else if (cmd === 'C' && seg.length >= 7) {
        const nx = seg[5];
        const ny = seg[6];
        if (distToSegmentSq(lx, ly, prevX, prevY, nx, ny) <= localTolSq) {
          return true;
        }
        prevX = nx;
        prevY = ny;
      }
    }
    return false;
  }

  // 3. Large dashed zone/container rects: match border frame so erasing inside objects won't wipe zone
  if (
    obj.type === 'rect' &&
    Array.isArray(obj.strokeDashArray) &&
    bound.width > 180 &&
    bound.height > 140
  ) {
    const borderTol = Math.max(16, tolerance * 1.4);
    const nearLeft = Math.abs(point.x - bound.left) <= borderTol;
    const nearRight = Math.abs(point.x - (bound.left + bound.width)) <= borderTol;
    const nearTop = Math.abs(point.y - bound.top) <= borderTol;
    const nearBottom = Math.abs(point.y - (bound.top + bound.height)) <= borderTol;
    return nearLeft || nearRight || nearTop || nearBottom;
  }

  return Boolean(obj.containsPoint?.(new Point(point.x, point.y)));
}

/** Dims the topmost erasable object under point and stages it for deletion on pointer release. */
function markErasableHitAt(
  canvas: Canvas,
  point: { x: number; y: number },
  pending: Map<FabricObject, number>
): boolean {
  const tolerance = Math.max(10, 12 / (canvas.getZoom() || 1));
  const objects = canvas.getObjects();
  for (let i = objects.length - 1; i >= 0; i--) {
    const obj: any = objects[i];
    if (!obj || obj.isGuideline || obj.isAnchorPoint || pending.has(obj)) continue;
    if (isPointHittingErasableObject(obj, point, tolerance)) {
      pending.set(obj, typeof obj.opacity === 'number' ? obj.opacity : 1);
      obj.set({ opacity: 0.24, dirty: true });
      canvas.requestRenderAll();
      return true;
    }
  }
  return false;
}

/** Removes objects, detaches any connectors referencing them, and emits Socket removals. */
function removeCanvasObjects(canvas: Canvas, targets: FabricObject[]) {
  if (targets.length === 0) return;
  const removedIds = new Set<string>();
  targets.forEach((obj: any) => {
    if (obj?.id) removedIds.add(obj.id);
  });

  if (removedIds.size > 0) {
    canvas.getObjects().forEach((o: any) => {
      if (!o.isConnector) return;
      if (o.fromId && removedIds.has(o.fromId)) {
        o.fromId = undefined;
        o.fromAnchor = undefined;
      }
      if (o.toId && removedIds.has(o.toId)) {
        o.toId = undefined;
        o.toAnchor = undefined;
      }
    });
  }

  targets.forEach((obj: any) => {
    canvas.remove(obj);
  });
}

const CUSTOM_SERIALIZE_PROPS = [
  'id', 'name', 'shadow', 'rx', 'ry', 'strokeDashArray', 'strokeWidth',
  'fontSize', 'fontFamily', 'textAlign', 'isConnector', 'isCurved',
  'curvature', 'arrowhead', 'fromId', 'toId', 'fromAnchor', 'toAnchor',
  'isRough', 'isSticky', 'isCompoundShape', 'isDiagramPath', 'preserveFill',
  'isFrame', 'frameTitle', 'perPixelTargetFind',
  'strokeLineCap', 'strokeLineJoin', 'subTargetCheck', 'interactive', 'editable', 'src',
];

const isTextObject = (obj: any): boolean =>
  Boolean(obj && (obj.type === 'textbox' || obj.type === 'i-text'));

function prepareHydratedObject(obj: any) {
  if (!obj) return;
  if (obj.isConnector || obj.type === 'line') {
    attachArrowHead(obj as Line);
  }
  if (obj.isFrame) {
    obj.set({ perPixelTargetFind: true, targetFindTolerance: 10 });
  }
  if (obj.type === 'group') {
    const group = obj as Group;
    const groupChildren = group.getObjects();
    groupChildren.forEach((child: any) => {
      if (child.isConnector || child.type === 'line') {
        attachArrowHead(child as Line);
      }
    });
    if (groupChildren.some((child) => isTextObject(child))) {
      group.set({ subTargetCheck: true, interactive: false, objectCaching: false } as any);
      groupChildren.forEach((child: any) => {
        if (isTextObject(child)) {
          child.set({ editable: true });
        } else if (!(group as any).isCompoundShape) {
          child.set({ selectable: false, evented: false });
        }
      });
    }
  }
}

function applyStylePropertyToObject(
  obj: any,
  prop: 'fill' | 'stroke' | 'strokeWidth' | 'strokeDashArray',
  value: any
) {
  if (obj.type === 'group') {
    const children = (obj as Group).getObjects();
    if (obj.isCompoundShape) {
      children.forEach((child: any) => {
        if (isTextObject(child)) return;
        if (prop === 'fill' && child.preserveFill) return;
        if (prop !== 'fill' && child.preserveFill && child.strokeWidth === 0) return;
        child.set(prop, value);
        child.set('dirty', true);
        child._roughDrawable = null;
        child._roughCacheKey = null;
      });
    } else {
      const bg = children[0] as any;
      if (bg) {
        bg.set(prop, value);
        bg.set('dirty', true);
        bg._roughDrawable = null;
        bg._roughCacheKey = null;
      }
    }
    obj.set('dirty', true);
  } else {
    obj.set(prop, value);
    obj.set('dirty', true);
    obj._roughDrawable = null;
    obj._roughDrawables = null;
    obj._roughCacheKey = null;
  }
  obj.setCoords();
}

function rehydrateConnectors(canvas: Canvas) {
  canvas.getObjects().forEach((obj: any) => {
    if (obj.isConnector) {
      attachArrowHead(obj as Line);
    }
  });
}

// Customize Fabric defaults for an ultra-premium feel
FabricObject.prototype.set({
  cornerColor: '#6366f1',
  cornerStrokeColor: '#ffffff',
  cornerStyle: 'circle',
  cornerSize: 10,
  transparentCorners: false,
  borderColor: '#6366f1',
  borderScaleFactor: 1.5,
  padding: 6,
  objectCaching: true,
});

export function useFabricCanvas(containerRef: React.RefObject<HTMLDivElement | null>) {
  const canvasRef = useRef<Canvas | null>(null);
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasVpt, setCanvasVpt] = useState<number[]>([1, 0, 0, 1, 0, 0]);

  const {
    activeTool,
    selectedFill,
    selectedStroke,
    strokeWidth,
    setStrokeWidth,
    setZoom,
    setActiveTool,
    setUndoRedoState,
    setSelectedObject,
    setHasObjects,
    roughMode,
    boardId,
    boardTitle,
    nickname,
    userColor,
    authToken,
    authUser,
    authRoute,
    isEditLocked,
    isPresenting,
    setIsMeetingLimitModalOpen,
  } = useCanvasStore();

  const authScope = authUser?.id || 'guest';
  const nicknameRef = useRef(nickname);
  nicknameRef.current = nickname;
  const userColorRef = useRef(userColor);
  userColorRef.current = userColor;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const isRoomHydratedRef = useRef(false);

  const isEditLockedRef = useRef(isEditLocked);
  isEditLockedRef.current = isEditLocked;
  const isPresentingRef = useRef(isPresenting);
  isPresentingRef.current = isPresenting;
  const boardIdRef = useRef(boardId);
  boardIdRef.current = boardId;
  const prevBoardIdRef = useRef(boardId);

  const blockIfLocked = useCallback(
    (openModal = true): boolean => {
      if (!isEditLockedRef.current) return false;
      if (openModal && useCanvasStore.getState().isTimerLocked) {
        setIsMeetingLimitModalOpen(true);
      }
      return true;
    },
    [setIsMeetingLimitModalOpen]
  );
  const blockIfLockedRef = useRef(blockIfLocked);
  blockIfLockedRef.current = blockIfLocked;

  // History stack for Undo/Redo
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const isUndoRedoActionRef = useRef<boolean>(false);

  // Guard against echo loops when receiving remote changes
  const isRemoteMutationRef = useRef<boolean>(false);
  const remoteMutationDepthRef = useRef<number>(0);
  const withRemoteMutation = useCallback((fn: () => void) => {
    remoteMutationDepthRef.current += 1;
    isRemoteMutationRef.current = true;
    try {
      fn();
    } finally {
      remoteMutationDepthRef.current = Math.max(0, remoteMutationDepthRef.current - 1);
      isRemoteMutationRef.current = remoteMutationDepthRef.current > 0;
    }
  }, []);
  const cursorThrottleRef = useRef<number>(0);
  const transformThrottleRef = useRef<number>(0);
  const currentLockedIdRef = useRef<string | null>(null);

  // Panning state
  const isPanningRef = useRef<boolean>(false);
  const lastPanPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isSpacePressedRef = useRef<boolean>(false);

  // Active tool & drawing style refs for fresh access inside event callbacks
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const selectedFillRef = useRef(selectedFill);
  selectedFillRef.current = selectedFill;
  const selectedStrokeRef = useRef(selectedStroke);
  selectedStrokeRef.current = selectedStroke;
  const strokeWidthRef = useRef(strokeWidth);
  strokeWidthRef.current = strokeWidth;

  // Interactive Drag-to-Create Shape Refs (Excalidraw UX)
  const isDrawingShapeRef = useRef<boolean>(false);
  const shapeStartPointRef = useRef<{ x: number; y: number } | null>(null);
  const currentDrawingObjectRef = useRef<FabricObject | null>(null);
  const updateSelectionStateRef = useRef<() => void>(() => {});
  const fitToContentRef = useRef<(maxFitZoom?: number) => void>(() => {});
  const resetZoomRef = useRef<() => void>(() => {});
  const lastMouseScenePointRef = useRef<{ x: number; y: number } | null>(null);
  const addImageFromURLRef = useRef<(dataUrl: string, x?: number, y?: number) => Promise<void>>(async () => {});
  const addDrawioShapeRef = useRef<(shapeId: DrawioShapeId, x?: number, y?: number) => void>(() => {});
  const openJSONFileRef = useRef<(file: File) => void>(() => {});
  const beginInlineTextEditRef = useRef<(target: any, pointerEvent?: any) => boolean>(() => false);
  const editingGroupRef = useRef<Group | null>(null);
  const presentationAnimRef = useRef<number | null>(null);
  const nextSlideRef = useRef<() => void>(() => {});
  const prevSlideRef = useRef<() => void>(() => {});
  const stopPresentationRef = useRef<() => void>(() => {});
  const clipboardRef = useRef<{ objects: Record<string, any>[]; pasteCount: number } | null>(null);
  const copySelectedRef = useRef<() => boolean>(() => false);
  const pasteCopiedRef = useRef<() => Promise<void>>(async () => {});
  const duplicateSelectedRef = useRef<() => Promise<void>>(async () => {});

  // Laser Pointer & Spotlight State
  const isLaserActiveRef = useRef<boolean>(false);
  const laserThrottleRef = useRef<number>(0);

  // Interactive Whiteboard Eraser State
  const isErasingRef = useRef<boolean>(false);
  const erasedPendingRef = useRef<Map<FabricObject, number>>(new Map());
  const lastEraserPointRef = useRef<{ x: number; y: number } | null>(null);

  // "Follow Me" Viewport Synchronizer
  const viewportBroadcastThrottleRef = useRef<number>(0);

  const breakFollowMode = useCallback(() => {
    if (useCanvasStore.getState().followingSocketId !== null) {
      useCanvasStore.getState().setFollowingSocketId(null);
    }
  }, []);
  const breakFollowModeRef = useRef(breakFollowMode);
  breakFollowModeRef.current = breakFollowMode;

  const broadcastViewport = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const now = Date.now();
    if (now - viewportBroadcastThrottleRef.current < 40) return;
    viewportBroadcastThrottleRef.current = now;

    const vpt = canvas.viewportTransform;
    const zoom = canvas.getZoom();
    const sceneCenterX = (canvas.getWidth() / 2 - vpt[4]) / zoom;
    const sceneCenterY = (canvas.getHeight() / 2 - vpt[5]) / zoom;

    socketService.emitViewportMove(
      Math.round(sceneCenterX * 10) / 10,
      Math.round(sceneCenterY * 10) / 10,
      Math.round(zoom * 1000) / 1000
    );
  }, []);
  const broadcastViewportRef = useRef(broadcastViewport);
  broadcastViewportRef.current = broadcastViewport;

  // Helper to record history snapshot
  const saveHistory = useCallback(() => {
    if (!canvasRef.current || isUndoRedoActionRef.current || isRemoteMutationRef.current) return;
    try {
      const rawObj = (canvasRef.current as any).toObject(CUSTOM_SERIALIZE_PROPS);
      if (Array.isArray(rawObj.objects)) {
        rawObj.objects = rawObj.objects.filter(
          (o: any) => !o?.isAnchorPoint && !o?.isGuideline && !o?._isDrawingPreview
        );
      }
      const json = JSON.stringify(rawObj);
      if (historyIndexRef.current < historyRef.current.length - 1) {
        historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
      }
      historyRef.current.push(json);
      historyIndexRef.current = historyRef.current.length - 1;

      setUndoRedoState(
        historyIndexRef.current > 0,
        historyIndexRef.current < historyRef.current.length - 1
      );

      const objectsCount = Array.isArray(rawObj.objects) ? rawObj.objects.length : 0;
      setHasObjects(objectsCount > 0);

      // Auto-save board state to browser LocalStorage only after room hydration completes
      // (never overwrite saved cache during empty initial mount before room_init arrives)
      if (isRoomHydratedRef.current) {
        try {
          const activeBoardId = boardIdRef.current;
          localStorage.setItem(`collabspace_board_${activeBoardId}`, json);
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch (err) {
      console.error('History save error:', err);
    }
  }, [setUndoRedoState, setHasObjects]);

  const applyHistoryState = useCallback(async (targetState: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prevSerialized = new Map<string, string>();
    canvas.getObjects().forEach((o: any) => {
      if (o.id && !o.isGuideline && !o.isAnchorPoint) {
        prevSerialized.set(o.id, JSON.stringify(o.toObject(CUSTOM_SERIALIZE_PROPS)));
      }
    });

    remoteMutationDepthRef.current += 1;
    isRemoteMutationRef.current = true;
    try {
      await canvas.loadFromJSON(JSON.parse(targetState));
      rehydrateConnectors(canvas);
      canvas.requestRenderAll();
    } finally {
      remoteMutationDepthRef.current = Math.max(0, remoteMutationDepthRef.current - 1);
      isRemoteMutationRef.current = remoteMutationDepthRef.current > 0;
    }

    const nextIds = new Set<string>();
    canvas.getObjects().forEach((o: any) => {
      if (!o.id || o.isGuideline || o.isAnchorPoint) return;
      nextIds.add(o.id);
      const serializedObj = o.toObject(CUSTOM_SERIALIZE_PROPS);
      const serializedJson = JSON.stringify(serializedObj);
      const prevJson = prevSerialized.get(o.id);
      if (!prevJson) {
        socketService.emitObjectAdded(serializedObj);
      } else if (prevJson !== serializedJson) {
        socketService.emitObjectModified(serializedObj);
      }
    });
    prevSerialized.forEach((_val, prevId) => {
      if (!nextIds.has(prevId)) {
        socketService.emitObjectRemoved(prevId);
      }
    });

    setUndoRedoState(
      historyIndexRef.current > 0,
      historyIndexRef.current < historyRef.current.length - 1
    );
    setHasObjects(canvas.getObjects().length > 0);
    if (isRoomHydratedRef.current) {
      try {
        localStorage.setItem(`collabspace_board_${boardIdRef.current}`, targetState);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [setUndoRedoState, setHasObjects]);

  // Undo function
  const undo = useCallback(async () => {
    if (blockIfLocked()) return;
    if (!canvasRef.current || historyIndexRef.current <= 0) return;
    isUndoRedoActionRef.current = true;
    historyIndexRef.current -= 1;
    const targetState = historyRef.current[historyIndexRef.current];
    if (targetState) {
      await applyHistoryState(targetState);
    }
    isUndoRedoActionRef.current = false;
  }, [blockIfLocked, applyHistoryState]);

  // Redo function
  const redo = useCallback(async () => {
    if (blockIfLocked()) return;
    if (!canvasRef.current || historyIndexRef.current >= historyRef.current.length - 1) return;
    isUndoRedoActionRef.current = true;
    historyIndexRef.current += 1;
    const targetState = historyRef.current[historyIndexRef.current];
    if (targetState) {
      await applyHistoryState(targetState);
    }
    isUndoRedoActionRef.current = false;
  }, [blockIfLocked, applyHistoryState]);

  // Connect Socket.IO on mount / board change / auth account switch,
  // and immediately leave the room on tab close, project close, or navigation away from /b/:id
  useEffect(() => {
    isRoomHydratedRef.current = false;
    if (prevBoardIdRef.current !== boardId) {
      prevBoardIdRef.current = boardId;
      const canvas = canvasRef.current;
      if (canvas) {
        isRemoteMutationRef.current = true;
        clearGuidelines(canvas);
        clearAnchorPoints(canvas);
        canvas.discardActiveObject();
        const existing = canvas.getObjects();
        if (existing.length > 0) {
          canvas.remove(...existing);
        }
        canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
        setCanvasVpt([1, 0, 0, 1, 0, 0]);
        setZoom(1);
        canvas.requestRenderAll();
        isRemoteMutationRef.current = false;
      }
      historyRef.current = [];
      historyIndexRef.current = -1;
      setUndoRedoState(false, false);
      setHasObjects(false);
      setSelectedObject(null);
    }

    if (authRoute !== 'board') {
      socketService.disconnect();
      return;
    }

    socketService.connect(boardId, nicknameRef.current, userColorRef.current, authTokenRef.current);

    let didUnloadLeave = false;
    const handleUnloadLeave = () => {
      if (didUnloadLeave) return;
      didUnloadLeave = true;
      socketService.leaveActiveRoomImmediately(true);
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted && !socketService.isConnectedTo(boardId)) {
        didUnloadLeave = false;
        socketService.connect(
          boardId,
          nicknameRef.current,
          userColorRef.current,
          authTokenRef.current
        );
      }
    };

    window.addEventListener('pagehide', handleUnloadLeave);
    window.addEventListener('beforeunload', handleUnloadLeave);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('pagehide', handleUnloadLeave);
      window.removeEventListener('beforeunload', handleUnloadLeave);
      window.removeEventListener('pageshow', handlePageShow);
      socketService.disconnect();
    };
  }, [boardId, authScope, authRoute, setUndoRedoState, setHasObjects, setSelectedObject, setZoom]);

  // Initialize Canvas
  useEffect(() => {
    if (!containerRef.current) return;

    const canvasEl = document.createElement('canvas');
    canvasElementRef.current = canvasEl;
    containerRef.current.appendChild(canvasEl);

    const width = containerRef.current.clientWidth || window.innerWidth;
    const height = containerRef.current.clientHeight || window.innerHeight;

    const canvas = new Canvas(canvasEl, {
      width,
      height,
      selection: true,
      preserveObjectStacking: true,
      targetFindTolerance: 8,
      stopContextMenu: true,
      fireRightClick: true,
      fireMiddleClick: true,
    });
    // Premium Marquee Multi-Selection Box styling (Figma / Excalidraw UX)
    canvas.selectionColor = 'rgba(99, 102, 241, 0.12)';
    canvas.selectionBorderColor = '#6366f1';
    canvas.selectionLineWidth = 1.5;
    canvas.selectionDashArray = [4, 4];
    canvasRef.current = canvas;

    // Initial brush setup
    const brush = new PencilBrush(canvas);
    brush.color = selectedStroke;
    brush.width = strokeWidth;
    canvas.freeDrawingBrush = brush;

    saveHistory();

    // Mouse wheel: Page Scroll (Vertical & Horizontal) + Pinch/Ctrl-Zoom
    const handleMouseWheel = (opt: TPointerEventInfo<WheelEvent>) => {
      const e = opt.e;
      e.preventDefault();
      e.stopPropagation();

      breakFollowModeRef.current();

      // Zoom when Ctrl / Meta is pressed (or trackpad pinch gesture)
      if (e.ctrlKey || e.metaKey) {
        const delta = e.deltaY;
        let currentZoom = canvas.getZoom();
        currentZoom *= 0.999 ** delta;
        if (currentZoom > 5) currentZoom = 5;
        if (currentZoom < 0.1) currentZoom = 0.1;

        const point = new Point(e.offsetX, e.offsetY);
        canvas.zoomToPoint(point, currentZoom);
        setZoom(Math.round(currentZoom * 100) / 100);
        setCanvasVpt([...canvas.viewportTransform]);
        broadcastViewportRef.current();
        if (canvas.getActiveObject()) {
          updateSelectionStateRef.current();
        }
        return;
      }

      // Normal Page Scroll
      let dx = e.deltaX;
      let dy = e.deltaY;
      if (e.shiftKey && Math.abs(dx) < Math.abs(dy)) {
        dx = dy;
        dy = 0;
      }

      canvas.relativePan(new Point(-dx, -dy));
      setCanvasVpt([...canvas.viewportTransform]);
      broadcastViewportRef.current();
      if (canvas.getActiveObject()) {
        updateSelectionStateRef.current();
      }
    };

    // Pan handling
    // 1. Mouse Down: Pan or start interactive shape swipe/drag
    const handleMouseDown = (opt: any) => {
      const e = opt.e;
      if (
        isSpacePressedRef.current ||
        e.button === 1 ||
        activeToolRef.current === 'hand' ||
        ((isEditLockedRef.current || isPresentingRef.current) &&
          e.button === 0 &&
          activeToolRef.current !== 'laser')
      ) {
        breakFollowModeRef.current();
        isPanningRef.current = true;
        canvas.selection = false;
        lastPanPosRef.current = { x: e.clientX, y: e.clientY };
        canvas.defaultCursor = 'grabbing';
        canvas.setCursor('grabbing');
        return;
      }

      if (e.button !== 0) return; // Left mouse button only

      const currentTool = activeToolRef.current;
      const point = canvas.getScenePoint ? canvas.getScenePoint(opt.e) : (canvas as any).getPointer(opt.e);
      if (!point) return;

      // Laser Pointer / Spotlight Tool: Click to pulse or start drawing glowing presentation beam (allowed even in View-Only / Presentation)
      if (currentTool === 'laser') {
        isLaserActiveRef.current = true;
        const color = userColor || '#ef4444';
        emitLocalLaserPoint(point.x, point.y, color);
        socketService.emitLaserPointer(Math.round(point.x), Math.round(point.y), color);
        socketService.emitCursorMove(Math.round(point.x), Math.round(point.y));
        return;
      }

      if (isEditLockedRef.current || isPresentingRef.current) return;

      // Object Eraser Tool: Click or swipe to dim & remove touched objects
      if (currentTool === 'eraser') {
        isErasingRef.current = true;
        erasedPendingRef.current.clear();
        lastEraserPointRef.current = { x: point.x, y: point.y };
        markErasableHitAt(canvas, point, erasedPendingRef.current);
        return;
      }

      // Excalidraw Text Tool: Click to start clean auto-sizing inline text directly at point (no box)
      if (currentTool === 'text') {
        const isDarkTheme = useCanvasStore.getState().theme === 'dark';
        const inlineText = new IText('', {
          id: nanoid(8),
          left: point.x,
          top: point.y,
          originX: 'left',
          originY: 'center',
          fontSize: 18,
          fontFamily: 'Plus Jakarta Sans',
          fill: isDarkTheme ? '#f8fafc' : '#1e293b',
          editable: true,
          hasBorders: false,
          hasControls: false,
          cursorColor: '#6366f1',
          _isDrawingPreview: true,
        } as any);
        canvas.add(inlineText);
        canvas.setActiveObject(inlineText);
        inlineText.enterEditing();
        canvas.requestRenderAll();
        setSelectedObject(null);
        setActiveTool('select');
        return;
      }

      // Excalidraw Shape Drawing: Click on screen & swipe/drag to create
      if (['rectangle', 'circle', 'diamond', 'sticky', 'arrow', 'frame'].includes(currentTool)) {
        canvas.discardActiveObject();
        setSelectedObject(null);
        isDrawingShapeRef.current = true;
        shapeStartPointRef.current = { x: point.x, y: point.y };

        const fill = selectedFillRef.current; // 'transparent' by default
        const stroke = selectedStrokeRef.current; // '#1e293b' black by default
        const width = strokeWidthRef.current || 2;

        let shape: FabricObject | null = null;
        if (currentTool === 'rectangle') {
          shape = new Rect({
            id: nanoid(8),
            left: point.x,
            top: point.y,
            originX: 'left',
            originY: 'top',
            width: 2,
            height: 2,
            fill: fill,
            stroke: stroke,
            strokeWidth: width,
            rx: 6,
            ry: 6,
            strokeUniform: true,
            selectable: false,
            evented: false,
          } as any);
        } else if (currentTool === 'circle') {
          shape = new Circle({
            id: nanoid(8),
            left: point.x,
            top: point.y,
            originX: 'left',
            originY: 'top',
            radius: 1,
            fill: fill,
            stroke: stroke,
            strokeWidth: width,
            strokeUniform: true,
            selectable: false,
            evented: false,
          } as any);
        } else if (currentTool === 'diamond') {
          shape = new Polygon(
            [
              { x: 1, y: 0 },
              { x: 2, y: 1 },
              { x: 1, y: 2 },
              { x: 0, y: 1 },
            ],
            {
              id: nanoid(8),
              left: point.x,
              top: point.y,
              originX: 'left',
              originY: 'top',
              fill: fill,
              stroke: stroke,
              strokeWidth: width,
              strokeUniform: true,
              selectable: false,
              evented: false,
            } as any
          );
        } else if (currentTool === 'sticky') {
          shape = new Rect({
            id: nanoid(8),
            left: point.x,
            top: point.y,
            originX: 'left',
            originY: 'top',
            width: 2,
            height: 2,
            fill: fill === 'transparent' ? '#fef08a' : fill,
            stroke: '#eab308',
            strokeWidth: 1,
            rx: 6,
            ry: 6,
            selectable: false,
            evented: false,
          } as any);
        } else if (currentTool === 'frame') {
          const existingFrameCount = canvas.getObjects().filter((o: any) => o.isFrame).length;
          shape = new Rect({
            id: nanoid(8),
            left: point.x,
            top: point.y,
            originX: 'left',
            originY: 'top',
            width: 2,
            height: 2,
            fill: 'transparent',
            stroke: stroke === '#1e293b' ? '#6366f1' : stroke,
            strokeWidth: 2,
            strokeDashArray: [8, 6],
            rx: 12,
            ry: 12,
            strokeUniform: true,
            perPixelTargetFind: true,
            targetFindTolerance: 10,
            isFrame: true,
            frameTitle: `Slide ${existingFrameCount + 1}`,
            isRough: false,
            selectable: false,
            evented: false,
          } as any);
        } else if (currentTool === 'arrow') {
          const zoomVal = Math.max(0.25, canvas.getZoom() || 1);
          const nearStart = findNearestAnchor(point.x, point.y, canvas, undefined, Math.max(30, 32 / zoomVal));
          let startX = point.x;
          let startY = point.y;
          let fromId: string | undefined;
          let fromAnchor: AnchorType | undefined;
          if (nearStart) {
            startX = nearStart.anchor.x;
            startY = nearStart.anchor.y;
            fromId = nearStart.shapeId;
            fromAnchor = nearStart.anchor.type;
            shapeStartPointRef.current = { x: startX, y: startY };
          }
          shape = createSmartConnector({
            x1: startX,
            y1: startY,
            x2: startX,
            y2: startY,
            fromId,
            fromAnchor,
            stroke: stroke,
            strokeWidth: width + 1,
            isCurved: false,
          });
          shape.set({ selectable: false, evented: false });
        }

        if (shape) {
          (shape as any)._isDrawingPreview = true;
          canvas.add(shape);
          currentDrawingObjectRef.current = shape;
          canvas.requestRenderAll();
        }
      }
    };

    // 2. Mouse Move: Pan, drag-resize shape ("swipe"), and cursor broadcast
    const handleMouseMove = (opt: any) => {
      // Pan movement
      if (isPanningRef.current) {
        breakFollowModeRef.current();
        const e = opt.e;
        const deltaX = e.clientX - lastPanPosRef.current.x;
        const deltaY = e.clientY - lastPanPosRef.current.y;
        lastPanPosRef.current = { x: e.clientX, y: e.clientY };
        canvas.relativePan(new Point(deltaX, deltaY));
        setCanvasVpt([...canvas.viewportTransform]);
        broadcastViewportRef.current();
        if (canvas.getActiveObject()) {
          updateSelectionStateRef.current();
        }
      }

      // Interactive Shape Drag Sizing ("Swipe screen to size shape")
      if (isDrawingShapeRef.current && currentDrawingObjectRef.current && shapeStartPointRef.current) {
        const point = canvas.getScenePoint ? canvas.getScenePoint(opt.e) : (canvas as any).getPointer(opt.e);
        if (point) {
          const start = shapeStartPointRef.current;
          const currentObj = currentDrawingObjectRef.current;
          const tool = activeToolRef.current;

          const left = Math.min(start.x, point.x);
          const top = Math.min(start.y, point.y);
          const w = Math.max(2, Math.abs(point.x - start.x));
          const h = Math.max(2, Math.abs(point.y - start.y));

          if (tool === 'rectangle' || tool === 'sticky' || tool === 'frame') {
            currentObj.set({ left, top, width: w, height: h, dirty: true });
          } else if (tool === 'circle') {
            const radius = Math.max(w, h) / 2;
            const circleLeft = point.x < start.x ? start.x - radius * 2 : start.x;
            const circleTop = point.y < start.y ? start.y - radius * 2 : start.y;
            currentObj.set({ left: circleLeft, top: circleTop, radius, dirty: true });
          } else if (tool === 'diamond') {
            const pts = [
              { x: w / 2, y: 0 },
              { x: w, y: h / 2 },
              { x: w / 2, y: h },
              { x: 0, y: h / 2 },
            ];
            (currentObj as Polygon).set({ left, top, points: pts, dirty: true });
            (currentObj as Polygon).setDimensions();
            (currentObj as any)._roughDrawable = null;
            (currentObj as any)._roughCacheKey = null;
          } else if (tool === 'arrow') {
            const zoomVal = Math.max(0.25, canvas.getZoom() || 1);
            const snapDist = Math.max(30, 32 / zoomVal);
            const near = findNearestAnchor(point.x, point.y, canvas, (currentObj as any).fromId, snapDist);
            if (near) {
              const targetShape = canvas.getObjects().find((o: any) => o.id === near.shapeId);
              if (targetShape) showShapeAnchorPoints(targetShape, canvas, near.anchor.type);
              (currentObj as Line).set({ x1: start.x, y1: start.y, x2: near.anchor.x, y2: near.anchor.y });
              (currentObj as any).toId = near.shapeId;
              (currentObj as any).toAnchor = near.anchor.type;
            } else {
              (currentObj as Line).set({ x1: start.x, y1: start.y, x2: point.x, y2: point.y });
              (currentObj as any).toId = undefined;
              (currentObj as any).toAnchor = undefined;
              const hovered = findHoveredShape(point.x, point.y, canvas, (currentObj as any).fromId, Math.max(24, 26 / zoomVal));
              if (hovered) {
                showShapeAnchorPoints(hovered, canvas);
              } else {
                clearAnchorPoints(canvas);
              }
            }
          }

          currentObj.setCoords();
          canvas.requestRenderAll();
        }
      }

      // Track mouse scene coordinate for clipboard paste & cursor broadcast
      const currentPoint = canvas.getScenePoint ? canvas.getScenePoint(opt.e) : (canvas as any).getPointer(opt.e);
      if (currentPoint) {
        lastMouseScenePointRef.current = { x: currentPoint.x, y: currentPoint.y };
      }

      // Show hovered box highlight + 4 connection anchor dots when Arrow tool hovers over any shape
      if (
        activeToolRef.current === 'arrow' &&
        !isDrawingShapeRef.current &&
        !isPanningRef.current &&
        !isEditLockedRef.current &&
        !isPresentingRef.current &&
        currentPoint
      ) {
        const zoomVal = Math.max(0.25, canvas.getZoom() || 1);
        const snapDist = Math.max(30, 32 / zoomVal);
        const near = findNearestAnchor(currentPoint.x, currentPoint.y, canvas, undefined, snapDist);
        if (near) {
          const targetShape = canvas.getObjects().find((o: any) => o.id === near.shapeId);
          if (targetShape) {
            showShapeAnchorPoints(targetShape, canvas, near.anchor.type);
          }
        } else {
          const hovered = findHoveredShape(
            currentPoint.x,
            currentPoint.y,
            canvas,
            undefined,
            Math.max(20, 22 / zoomVal)
          );
          if (hovered) {
            showShapeAnchorPoints(hovered, canvas);
          } else {
            clearAnchorPoints(canvas);
          }
        }
      }

      // Throttled Real-Time Cursor streaming (world coordinates)
      const now = Date.now();
      if (now - cursorThrottleRef.current > 30) {
        if (currentPoint) {
          socketService.emitCursorMove(Math.round(currentPoint.x), Math.round(currentPoint.y));
          cursorThrottleRef.current = now;
        }
      }

      // Erase objects continuously as cursor swipes across canvas
      if (activeToolRef.current === 'eraser' && isErasingRef.current && currentPoint) {
        const prev = lastEraserPointRef.current || currentPoint;
        const dist = Math.hypot(currentPoint.x - prev.x, currentPoint.y - prev.y);
        const steps = Math.max(1, Math.min(16, Math.ceil(dist / 12)));
        for (let s = 1; s <= steps; s++) {
          const sx = prev.x + ((currentPoint.x - prev.x) * s) / steps;
          const sy = prev.y + ((currentPoint.y - prev.y) * s) / steps;
          markErasableHitAt(canvas, { x: sx, y: sy }, erasedPendingRef.current);
        }
        lastEraserPointRef.current = { x: currentPoint.x, y: currentPoint.y };
      }

      // Stream glowing laser pointer points when laser tool is actively drawn
      if (activeToolRef.current === 'laser' && currentPoint) {
        if (isLaserActiveRef.current && now - laserThrottleRef.current > 16) {
          laserThrottleRef.current = now;
          const color = userColor || '#ef4444';
          emitLocalLaserPoint(currentPoint.x, currentPoint.y, color);
          socketService.emitLaserPointer(Math.round(currentPoint.x), Math.round(currentPoint.y), color);
        }
      }
    };

    // 3. Mouse Up: Commit created shape, make selectable, and switch to select tool
    const handleMouseUp = () => {
      clearGuidelines(canvas);
      clearAnchorPoints(canvas);
      if (activeToolRef.current === 'laser') {
        isLaserActiveRef.current = false;
      }
      if (isErasingRef.current) {
        isErasingRef.current = false;
        lastEraserPointRef.current = null;
        if (erasedPendingRef.current.size > 0) {
          const targets = Array.from(erasedPendingRef.current.keys());
          erasedPendingRef.current.clear();
          removeCanvasObjects(canvas, targets);
          canvas.discardActiveObject();
          canvas.requestRenderAll();
          setHasObjects(canvas.getObjects().length > 0);
          saveHistory();
          updateSelectionStateRef.current();
        }
      }
      if (isPanningRef.current) {
        isPanningRef.current = false;
        canvas.selection = activeToolRef.current === 'select';
        canvas.defaultCursor = activeToolRef.current === 'hand' ? 'grab' : 'default';
        canvas.setCursor(canvas.defaultCursor);
      }

      // Finalize interactive shape creation
      if (isDrawingShapeRef.current && currentDrawingObjectRef.current && shapeStartPointRef.current) {
        const currentObj = currentDrawingObjectRef.current;
        const start = shapeStartPointRef.current;
        const tool = activeToolRef.current;

        const bound = currentObj.getBoundingRect();
        const isJustClick =
          tool !== 'arrow'
            ? bound.width < 12 || bound.height < 12
            : Math.hypot((currentObj as any).x2 - (currentObj as any).x1, (currentObj as any).y2 - (currentObj as any).y1) < 12;

        if (isJustClick) {
          if (tool === 'rectangle') {
            currentObj.set({ left: start.x - 75, top: start.y - 45, width: 150, height: 90, dirty: true });
          } else if (tool === 'circle') {
            currentObj.set({ left: start.x - 50, top: start.y - 50, radius: 50, dirty: true });
          } else if (tool === 'diamond') {
            const w = 136;
            const h = 110;
            const pts = [
              { x: w / 2, y: 0 },
              { x: w, y: h / 2 },
              { x: w / 2, y: h },
              { x: 0, y: h / 2 },
            ];
            (currentObj as Polygon).set({
              left: start.x - w / 2,
              top: start.y - h / 2,
              points: pts,
              dirty: true,
            });
            (currentObj as Polygon).setDimensions();
            (currentObj as any)._roughDrawable = null;
            (currentObj as any)._roughCacheKey = null;
          } else if (tool === 'sticky') {
            currentObj.set({ left: start.x - 80, top: start.y - 80, width: 160, height: 160, dirty: true });
          } else if (tool === 'frame') {
            currentObj.set({ left: start.x - 480, top: start.y - 270, width: 960, height: 540, dirty: true });
          } else if (tool === 'arrow') {
            (currentObj as Line).set({ x1: start.x, y1: start.y, x2: start.x + 130, y2: start.y });
          }
        }

        currentObj.set({ selectable: true, evented: true, dirty: true });
        currentObj.setCoords();

        if (tool === 'sticky') {
          const finalLeft = currentObj.left;
          const finalTop = currentObj.top;
          const finalWidth = (currentObj as any).width || 160;
          const finalHeight = (currentObj as any).height || 160;
          canvas.remove(currentObj);

          const bg = new Rect({
            left: 0,
            top: 0,
            originX: 'left',
            originY: 'top',
            width: finalWidth,
            height: finalHeight,
            fill: selectedFillRef.current === 'transparent' ? '#fef08a' : selectedFillRef.current,
            rx: 6,
            ry: 6,
            shadow: new Shadow({ color: 'rgba(0,0,0,0.15)', blur: 12, offsetX: 0, offsetY: 4 }),
          });
          const tb = new Textbox('Idea or task...', {
            left: 14,
            top: 14,
            originX: 'left',
            originY: 'top',
            width: finalWidth - 28,
            fontSize: 15,
            fontFamily: 'Plus Jakarta Sans',
            fill: '#1e293b',
            editable: true,
            cursorColor: '#6366f1',
          });
          const stickyGroup = new Group([bg, tb], {
            id: nanoid(8),
            left: finalLeft,
            top: finalTop,
            originX: 'left',
            originY: 'top',
            subTargetCheck: true,
            objectCaching: false,
            isSticky: true,
          } as any);
          canvas.add(stickyGroup);
          canvas.setActiveObject(stickyGroup);
          saveHistory();
        } else {
          delete (currentObj as any)._isDrawingPreview;
          if (tool === 'frame') {
            canvas.sendObjectToBack(currentObj);
          }
          canvas.setActiveObject(currentObj);
          saveHistory();
          socketService.emitObjectAdded(
            (currentObj as any).toObject(CUSTOM_SERIALIZE_PROPS)
          );
        }

        canvas.requestRenderAll();
        setHasObjects(canvas.getObjects().length > 0);

        // Reset drawing state & return to select tool (Excalidraw UX)
        isDrawingShapeRef.current = false;
        shapeStartPointRef.current = null;
        currentDrawingObjectRef.current = null;
        setActiveTool('select');
      }
    };

    // 4. Double Click / Direct Inline Group Text Editing
    const beginInlineTextEdit = (target: any, pointerEvent?: any): boolean => {
      if (!target || blockIfLockedRef.current(true) || isPresentingRef.current) return false;

      const resolvedGroup =
        target.type === 'group'
          ? (target as Group)
          : isTextObject(target) && (target.group?.type === 'group' || target.parent?.type === 'group')
            ? ((target.group || target.parent) as Group)
            : null;

      if (resolvedGroup) {
        const textInGroup = resolvedGroup.getObjects().find((o) => isTextObject(o)) as Textbox | IText | undefined;
        if (!textInGroup) return false;

        resolvedGroup.getObjects().forEach((child: any) => {
          if (!isTextObject(child)) {
            child.set({ selectable: false, evented: false });
          }
        });
        resolvedGroup.set({ interactive: true, objectCaching: false, dirty: true } as any);
        editingGroupRef.current = resolvedGroup;

        textInGroup.set({
          editable: true,
          selectable: true,
          evented: true,
          hasBorders: false,
          hasControls: false,
        });

        canvas.setActiveObject(textInGroup);
        textInGroup.enterEditing(pointerEvent);
        if (!pointerEvent) {
          textInGroup.selectAll();
        }
        textInGroup.hiddenTextarea?.focus();
        setSelectedObject(null);
        canvas.requestRenderAll();
        return true;
      }

      if (isTextObject(target)) {
        target.set({ editable: true, hasBorders: false, hasControls: false });
        canvas.setActiveObject(target);
        target.enterEditing(pointerEvent);
        if (!pointerEvent) {
          target.selectAll();
        }
        target.hiddenTextarea?.focus();
        setSelectedObject(null);
        canvas.requestRenderAll();
        return true;
      }

      return false;
    };
    beginInlineTextEditRef.current = beginInlineTextEdit;

    // 4. Double Click: Edit existing text/template label OR add new centered label inside shape
    const handleDoubleClick = (opt: any) => {
      if (blockIfLockedRef.current(true) || isPresentingRef.current) return;
      const target = opt.target;
      const point = canvas.getScenePoint ? canvas.getScenePoint(opt.e) : (canvas as any).getPointer(opt.e);
      if (!point) return;

      if (target && (isTextObject(target) || target.type === 'group')) {
        if (beginInlineTextEdit(target, opt.e)) {
          return;
        }
      }

      let posX = point.x;
      let posY = point.y;
      let textOriginX: 'left' | 'center' = 'left';
      let textAlignMode: 'left' | 'center' = 'left';
      const isDarkTheme = useCanvasStore.getState().theme === 'dark';
      let textColor = isDarkTheme ? '#f8fafc' : '#1e293b';

      if (
        target &&
        ['rect', 'circle', 'polygon', 'triangle', 'ellipse', 'path', 'group'].includes(target.type)
      ) {
        const bound = target.getBoundingRect();
        posX = bound.left + bound.width / 2;
        posY = bound.top + bound.height / 2;
        textOriginX = 'center';
        textAlignMode = 'center';
        const targetFill =
          target.type === 'group'
            ? ((target as Group).getObjects()[0]?.get('fill') as string)
            : (target.get('fill') as string);
        if (targetFill && targetFill !== 'transparent' && targetFill !== '#1e293b') {
          textColor = '#1e293b';
        }
      }

      const inlineText = new IText('', {
        id: nanoid(8),
        left: posX,
        top: posY,
        originX: textOriginX,
        originY: 'center',
        fontSize: 18,
        fontFamily: 'Plus Jakarta Sans',
        textAlign: textAlignMode,
        fill: textColor,
        editable: true,
        hasBorders: false,
        hasControls: false,
        cursorColor: '#6366f1',
      } as any);

      canvas.add(inlineText);
      canvas.setActiveObject(inlineText);
      inlineText.enterEditing();
      setSelectedObject(null);
      canvas.requestRenderAll();
    };

    // Selection changes & Ephemeral Locks
    const updateSelectionState = () => {
      const activeObj = canvas.getActiveObject();
      if (!activeObj) {
        if (currentLockedIdRef.current) {
          socketService.emitObjectUnlock(currentLockedIdRef.current);
          currentLockedIdRef.current = null;
        }
        setSelectedObject(null);
        return;
      }

      // Hide contextual toolbar while actively editing inline text so no box or bar blocks typing
      if ((activeObj as any).isEditing) {
        setSelectedObject(null);
        return;
      }

      const objId = (activeObj as any).id;
      if (objId && objId !== currentLockedIdRef.current) {
        if (currentLockedIdRef.current) {
          socketService.emitObjectUnlock(currentLockedIdRef.current);
        }
        currentLockedIdRef.current = objId;
        socketService.emitObjectLock(objId);
      }

      const bound = activeObj.getBoundingRect();
      const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const zoomX = vpt[0] || 1;
      const zoomY = vpt[3] || 1;
      const screenCenterX = (bound.left + bound.width / 2) * zoomX + (vpt[4] || 0);
      const screenTop = bound.top * zoomY + (vpt[5] || 0);
      const screenWidth = bound.width * zoomX;
      const screenHeight = bound.height * zoomY;
      let textObj: Textbox | IText | undefined;
      if (isTextObject(activeObj)) {
        textObj = activeObj as Textbox | IText;
      } else if (activeObj.type === 'group') {
        textObj = (activeObj as Group).getObjects().find((o) => isTextObject(o)) as Textbox | IText | undefined;
      }

      let fillVal = activeObj.get('fill') as string;
      let strokeVal = activeObj.get('stroke') as string;
      let strokeWidthVal = activeObj.get('strokeWidth') as number;
      let strokeDashVal = activeObj.get('strokeDashArray') as number[] | null;

      if (activeObj.type === 'group') {
        const bg = (activeObj as Group).getObjects()[0];
        if (bg) {
          fillVal = (bg.get('fill') as string) || fillVal;
          strokeVal = (bg.get('stroke') as string) || strokeVal;
          strokeWidthVal = (bg.get('strokeWidth') as number) ?? strokeWidthVal;
          strokeDashVal = (bg.get('strokeDashArray') as number[] | null) ?? strokeDashVal;
        }
      }

      const isMultiple = activeObj.type === 'activeselection';
      const isGroup = activeObj.type === 'group';
      const isSticky = !!(activeObj as any).isSticky;
      const isFrame = !!(activeObj as any).isFrame;
      const frameTitle = typeof (activeObj as any).frameTitle === 'string' ? (activeObj as any).frameTitle : undefined;
      const isRough = isFrame ? false : ((activeObj as any).isRough ?? useCanvasStore.getState().roughMode);

      setSelectedObject({
        id: objId,
        type: activeObj.type,
        fill: fillVal || (isTextObject(activeObj) ? '#1e293b' : 'transparent'),
        stroke: strokeVal || '#1e293b',
        strokeWidth: strokeWidthVal ?? 2,
        strokeDashArray: strokeDashVal || null,
        fontSize: textObj ? (textObj.fontSize || 18) : undefined,
        fontFamily: textObj ? (textObj.fontFamily || 'Plus Jakarta Sans') : undefined,
        textAlign: textObj ? (textObj.textAlign || 'left') : undefined,
        isConnector: !!(activeObj as any).isConnector,
        isCurved: !!(activeObj as any).isCurved,
        curvature: (activeObj as any).curvature || 0,
        arrowhead: (activeObj as any).arrowhead || 'end',
        opacity: activeObj.get('opacity') || 1,
        left: screenCenterX,
        top: screenTop,
        width: screenWidth,
        height: screenHeight,
        isMultiple,
        isGroup,
        isSticky,
        isFrame,
        frameTitle,
        canGroup: isMultiple,
        canUngroup: isGroup && !isSticky,
        isRough,
      });
    };
    updateSelectionStateRef.current = updateSelectionState;

    // Moving event (magnetic snapping, dynamic connectors, and real-time sync)
    const handleObjectMoving = (opt: any) => {
      const obj = opt.target;
      if (!obj || isRemoteMutationRef.current) return;

      // 1. Magnetic Snapping & Alignment Guides
      if (obj.type !== 'line' && !obj.isConnector) {
        const snap = handleObjectSnapping(obj, canvas);
        if (snap.snappedLeft !== undefined) {
          obj.set({ left: snap.snappedLeft });
        }
        if (snap.snappedTop !== undefined) {
          obj.set({ top: snap.snappedTop });
        }
        obj.setCoords();
      }

      // If moving an arrow/connector, show anchor points on hovered shape
      if (obj.isConnector) {
        const bound = obj.getBoundingRect();
        const center = { x: bound.left + bound.width / 2, y: bound.top + bound.height / 2 };
        const hovered = findHoveredShape(center.x, center.y, canvas, obj.id);
        if (hovered) {
          showShapeAnchorPoints(hovered, canvas);
        } else {
          clearAnchorPoints(canvas);
        }
      }

      // 2. Dynamic Connector lines follow shape
      updateAttachedConnectors(obj, canvas);

      // 3. Keep floating ContextualToolbar locked above/below moving selection
      if (canvas.getActiveObject()) {
        updateSelectionStateRef.current();
      }

      // 4. Real-time stream to collaborators
      const now = Date.now();
      if (now - transformThrottleRef.current > 30) {
        socketService.emitObjectTransforming({
          id: obj.id,
          left: Math.round(obj.left),
          top: Math.round(obj.top),
          scaleX: obj.scaleX,
          scaleY: obj.scaleY,
          angle: Math.round(obj.angle),
        });
        transformThrottleRef.current = now;
      }
    };

    canvas.on('mouse:wheel', handleMouseWheel);
    canvas.on('mouse:down', handleMouseDown);
    canvas.on('mouse:move', handleMouseMove);
    canvas.on('mouse:up', handleMouseUp);
    canvas.on('mouse:dblclick', handleDoubleClick);
    canvas.on('object:moving', handleObjectMoving);
    canvas.on('object:scaling', updateSelectionState);
    canvas.on('object:rotating', updateSelectionState);
    canvas.on('object:resizing', updateSelectionState);
    canvas.on('selection:created', updateSelectionState);
    canvas.on('after:render', () => drawFrameHeaderOverlay(canvas, isPresentingRef.current));
    canvas.on('selection:updated', updateSelectionState);
    canvas.on('selection:cleared', () => {
      clearAnchorPoints(canvas);
      if (currentLockedIdRef.current) {
        socketService.emitObjectUnlock(currentLockedIdRef.current);
        currentLockedIdRef.current = null;
      }
      setSelectedObject(null);
    });

    // Object mutation sync
    canvas.on('object:modified', (e) => {
      clearGuidelines(canvas);
      clearAnchorPoints(canvas);
      saveHistory();
      if (canvas.getActiveObject()) {
        updateSelectionStateRef.current();
      }
      if (!isRemoteMutationRef.current && e.target) {
        if ((e.target as any).isConnector || e.target.type === 'line') {
          syncLineSceneEndpoints(e.target as Line);
        }
        const serialized = (e.target as any).toObject(CUSTOM_SERIALIZE_PROPS);
        socketService.emitObjectModified(serialized);

        // Also broadcast updated coordinates for any attached connectors
        const shapeId = (e.target as any).id;
        if (shapeId) {
          const connectors = canvas.getObjects().filter(
            (obj: any) => obj.isConnector && (obj.fromId === shapeId || obj.toId === shapeId)
          );
          connectors.forEach((conn) => {
            socketService.emitObjectModified(
              (conn as any).toObject(CUSTOM_SERIALIZE_PROPS)
            );
          });
        }
      }
    });

    canvas.on('object:added', (e) => {
      setHasObjects(canvas.getObjects().length > 0);
      if (
        !isRemoteMutationRef.current &&
        e.target &&
        (e.target as any).id &&
        !(e.target as any)._isDrawingPreview
      ) {
        const serialized = (e.target as any).toObject(CUSTOM_SERIALIZE_PROPS);
        socketService.emitObjectAdded(serialized);
      }
    });

    canvas.on('path:created' as any, (e: any) => {
      const pathObj = e?.path;
      if (!pathObj || isRemoteMutationRef.current) return;
      if (!pathObj.id) {
        pathObj.set({ id: nanoid(8) });
      }
      pathObj.setCoords();
      saveHistory();
      setHasObjects(canvas.getObjects().length > 0);
      socketService.emitObjectAdded(pathObj.toObject(CUSTOM_SERIALIZE_PROPS));
    });

    canvas.on('object:removed', (e) => {
      setHasObjects(canvas.getObjects().length > 0);
      setSelectedObject(null);
      if (
        !isRemoteMutationRef.current &&
        e.target &&
        (e.target as any).id &&
        !(e.target as any)._isDrawingPreview
      ) {
        socketService.emitObjectRemoved((e.target as any).id);
      }
    });

    // Clean inline text UX: hide box border/controls while typing & auto-remove empty text objects on exit
    canvas.on('text:editing:entered' as any, (e: any) => {
      const target = e?.target;
      if (!target) return;
      target.set({ hasBorders: false, hasControls: false });
      setSelectedObject(null);
      canvas.requestRenderAll();
    });

    canvas.on('text:changed' as any, (e: any) => {
      const target = e?.target;
      if (!target) return;
      const parentGroup = target.group || target.parent || editingGroupRef.current;
      if (parentGroup && parentGroup.type === 'group') {
        parentGroup.set({ objectCaching: false, dirty: true } as any);
      }
      canvas.requestRenderAll();
    });

    canvas.on('text:editing:exited' as any, (e: any) => {
      const target = e?.target;
      if (!target) return;

      const parentGroup = target.group || target.parent || editingGroupRef.current;
      if (parentGroup && parentGroup.type === 'group') {
        editingGroupRef.current = null;
        parentGroup.set({ interactive: false, dirty: true } as any);
        parentGroup.setCoords();
      }

      const textContent = ((target.text as string) || '').trim();
      if (!parentGroup && isTextObject(target) && textContent === '') {
        canvas.remove(target);
        if (canvas.getActiveObject() === target) {
          canvas.discardActiveObject();
        }
        setSelectedObject(null);
        canvas.requestRenderAll();
        return;
      }

      target.set({ hasBorders: true, hasControls: true });
      target.setCoords();
      canvas.requestRenderAll();
      saveHistory();

      if (!isRemoteMutationRef.current) {
        const syncTarget = parentGroup || target;
        if ((syncTarget as any)._isDrawingPreview) {
          delete (syncTarget as any)._isDrawingPreview;
          socketService.emitObjectAdded((syncTarget as any).toObject(CUSTOM_SERIALIZE_PROPS));
        } else {
          socketService.emitObjectModified((syncTarget as any).toObject(CUSTOM_SERIALIZE_PROPS));
        }
      }
      updateSelectionStateRef.current();
    });

    // Register Remote Event Handlers from Socket Service
    socketService.onRemoteObjectTransforming = (data) => {
      const target = canvas.getObjects().find((o: any) => o.id === data.id);
      if (target) {
        isRemoteMutationRef.current = true;
        target.set({
          left: data.left,
          top: data.top,
          ...(data.scaleX ? { scaleX: data.scaleX } : {}),
          ...(data.scaleY ? { scaleY: data.scaleY } : {}),
          ...(data.angle !== undefined ? { angle: data.angle } : {}),
        });
        target.setCoords();
        updateAttachedConnectors(target, canvas);
        canvas.requestRenderAll();
        isRemoteMutationRef.current = false;
      }
    };

    const applyRemoteObjectUpdate = async (objData: any) => {
      const existing = canvas.getObjects().find((o: any) => o.id === objData.id);
      if (!existing) {
        const [enlivened] = await util.enlivenObjects([objData]);
        if (enlivened) {
          prepareHydratedObject(enlivened);
          if (isEditLockedRef.current || isPresentingRef.current || activeToolRef.current !== 'select') {
            (enlivened as FabricObject).set({
              selectable: false,
              evented: false,
            });
          }
          withRemoteMutation(() => {
            if (!canvas.getObjects().some((o: any) => o.id === objData.id)) {
              canvas.add(enlivened as FabricObject);
              if ((objData as any).isFrame) {
                canvas.sendObjectToBack(enlivened as FabricObject);
              }
            }
          });
        }
        canvas.requestRenderAll();
        setHasObjects(canvas.getObjects().length > 0);
        return;
      }

      const typeLower = String(objData.type || '').toLowerCase();
      const shouldReplaceViaEnliven =
        existing.type === 'group' ||
        typeLower === 'group' ||
        existing.type === 'line' ||
        typeLower === 'line' ||
        Boolean((existing as any).isConnector || objData.isConnector);

      if (shouldReplaceViaEnliven) {
        const [enlivened] = await util.enlivenObjects([objData]);
        if (enlivened) {
          prepareHydratedObject(enlivened);
          if (isEditLockedRef.current || isPresentingRef.current || activeToolRef.current !== 'select') {
            (enlivened as FabricObject).set({
              selectable: false,
              evented: false,
            });
          }
          withRemoteMutation(() => {
            const stackIndex = canvas.getObjects().indexOf(existing);
            canvas.remove(existing);
            if (stackIndex >= 0 && typeof (canvas as any).insertAt === 'function') {
              (canvas as any).insertAt(stackIndex, enlivened as FabricObject);
            } else {
              canvas.add(enlivened as FabricObject);
            }
            (enlivened as FabricObject).setCoords();
            updateAttachedConnectors(enlivened as FabricObject, canvas);
          });
        }
      } else {
        withRemoteMutation(() => {
          const { type: _omitType, ...cleanProps } = objData;
          existing.set(cleanProps);
          if (Array.isArray(objData.points) && typeof (existing as any).setDimensions === 'function') {
            (existing as any).setDimensions();
          }
          if (isTextObject(existing) && typeof (existing as any).initDimensions === 'function') {
            (existing as any).initDimensions();
          }
          (existing as any)._roughDrawable = null;
          (existing as any)._roughDrawables = null;
          (existing as any)._roughCacheKey = null;
          existing.set('dirty', true);
          if (isEditLockedRef.current || isPresentingRef.current || activeToolRef.current !== 'select') {
            existing.set({
              selectable: false,
              evented: false,
            });
          }
          if ((existing as any).isFrame) {
            existing.set({ perPixelTargetFind: true, targetFindTolerance: 10 });
            canvas.sendObjectToBack(existing);
          }
          existing.setCoords();
          updateAttachedConnectors(existing, canvas);
        });
      }
      canvas.requestRenderAll();
      setHasObjects(canvas.getObjects().length > 0);
    };

    socketService.onRemoteObjectModified = async (objData) => {
      await applyRemoteObjectUpdate(objData);
    };

    socketService.onRemoteObjectAdded = async (objData) => {
      const existing = canvas.getObjects().find((o: any) => o.id === objData.id);
      if (existing) {
        // Reconcile if a creator later sends updated finalized properties for the same ID
        if (currentLockedIdRef.current !== objData.id) {
          await applyRemoteObjectUpdate(objData);
        }
        return;
      }
      const [enlivened] = await util.enlivenObjects([objData]);
      if (enlivened) {
        prepareHydratedObject(enlivened);
        if (isEditLockedRef.current || isPresentingRef.current || activeToolRef.current !== 'select') {
          (enlivened as FabricObject).set({
            selectable: false,
            evented: false,
          });
        }
        withRemoteMutation(() => {
          if (!canvas.getObjects().some((o: any) => o.id === objData.id)) {
            canvas.add(enlivened as FabricObject);
            if ((objData as any).isFrame) {
              canvas.sendObjectToBack(enlivened as FabricObject);
            }
          }
        });
        canvas.requestRenderAll();
      }
      setHasObjects(canvas.getObjects().length > 0);
    };

    socketService.onRemoteObjectRemoved = (id) => {
      const target = canvas.getObjects().find((o: any) => o.id === id);
      if (target) {
        isRemoteMutationRef.current = true;
        canvas.remove(target);
        canvas.requestRenderAll();
        isRemoteMutationRef.current = false;
        setHasObjects(canvas.getObjects().length > 0);
      }
    };

    socketService.onRoomInitialized = async (objects) => {
      const currentObjects = canvas.getObjects();
      if (currentObjects.length > 0) {
        isRemoteMutationRef.current = true;
        canvas.discardActiveObject();
        canvas.remove(...currentObjects);
        isRemoteMutationRef.current = false;
      }

      if (!objects || Object.keys(objects).length === 0) {
        // Auto-restore saved design from browser LocalStorage if room has no DB objects yet
        const canRestoreAndSync = useCanvasStore.getState().canEditBoard;
        if (canRestoreAndSync) {
          try {
            const cachedJson = localStorage.getItem(`collabspace_board_${boardIdRef.current}`);
            if (cachedJson) {
              const parsed = JSON.parse(cachedJson);
              if (parsed.objects && parsed.objects.length > 0) {
                const enlivened = await util.enlivenObjects(parsed.objects);
                enlivened.forEach((item) => {
                  prepareHydratedObject(item);
                  if (isEditLockedRef.current || isPresentingRef.current) {
                    (item as FabricObject).set({ selectable: false, evented: false });
                  }
                  canvas.add(item as FabricObject);
                  if ((item as any).isFrame) {
                    canvas.sendObjectToBack(item as FabricObject);
                  }
                  socketService.emitObjectAdded(
                    (item as any).toObject(CUSTOM_SERIALIZE_PROPS)
                  );
                });
                canvas.requestRenderAll();
              }
            }
          } catch {
            // Ignore parse errors on corrupted cache
          }
        }
        isRoomHydratedRef.current = true;
        const initialJson = JSON.stringify((canvas as any).toObject(CUSTOM_SERIALIZE_PROPS));
        historyRef.current = [initialJson];
        historyIndexRef.current = 0;
        setUndoRedoState(false, false);
        setHasObjects(canvas.getObjects().length > 0);
        return;
      }

      isRemoteMutationRef.current = true;
      const list = Object.values(objects);
      const enlivened = await util.enlivenObjects(list);
      enlivened.forEach((item) => {
        prepareHydratedObject(item);
        if (isEditLockedRef.current || isPresentingRef.current) {
          (item as FabricObject).set({ selectable: false, evented: false });
        }
        canvas.add(item as FabricObject);
        if ((item as any).isFrame) {
          canvas.sendObjectToBack(item as FabricObject);
        }
      });
      canvas.requestRenderAll();
      isRemoteMutationRef.current = false;
      isRoomHydratedRef.current = true;

      const hydratedJson = JSON.stringify((canvas as any).toObject(CUSTOM_SERIALIZE_PROPS));
      historyRef.current = [hydratedJson];
      historyIndexRef.current = 0;
      setUndoRedoState(false, false);
      setHasObjects(canvas.getObjects().length > 0);
    };

    // "Follow Me" Viewport Synchronizer (follows presenter camera seamlessly)
    socketService.onUserViewport = (data) => {
      const currentFollowingId = useCanvasStore.getState().followingSocketId;
      if (currentFollowingId === data.socketId) {
        const targetZoom = data.zoom;
        const screenCenterX = canvas.getWidth() / 2;
        const screenCenterY = canvas.getHeight() / 2;
        const targetVpt4 = screenCenterX - data.sceneCenterX * targetZoom;
        const targetVpt5 = screenCenterY - data.sceneCenterY * targetZoom;

        canvas.setViewportTransform([targetZoom, 0, 0, targetZoom, targetVpt4, targetVpt5]);
        setCanvasVpt([...canvas.viewportTransform]);
        setZoom(Math.round(targetZoom * 100) / 100);
        canvas.requestRenderAll();
        if (canvas.getActiveObject()) {
          updateSelectionStateRef.current();
        }
      }
    };

    // Resize observer
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect;
        if (w > 0 && h > 0) {
          canvas.setDimensions({ width: w, height: h });
          canvas.requestRenderAll();
          if (canvas.getActiveObject()) {
            updateSelectionStateRef.current();
          }
        }
      }
    });
    resizeObserver.observe(containerRef.current);

    // Keyboard Shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isFabricTextarea = activeEl?.dataset?.fabric === 'textarea';
      const isInputFocused =
        (e.target as HTMLElement).tagName === 'INPUT' ||
        (e.target as HTMLElement).tagName === 'TEXTAREA' ||
        isFabricTextarea ||
        Boolean((canvas.getActiveObject() as any)?.isEditing) ||
        Boolean(editingGroupRef.current);

      if (isPresentingRef.current && !isInputFocused) {
        if (e.key === 'Escape') {
          e.preventDefault();
          stopPresentationRef.current();
          return;
        }
        if (
          e.key === 'ArrowRight' ||
          e.key === 'ArrowDown' ||
          e.key === 'PageDown' ||
          e.code === 'Space'
        ) {
          e.preventDefault();
          nextSlideRef.current();
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
          e.preventDefault();
          prevSlideRef.current();
          return;
        }
        if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          setActiveTool(activeToolRef.current === 'laser' ? 'hand' : 'laser');
          return;
        }
        return;
      }

      if (e.code === 'Space' && !isSpacePressedRef.current && (e.target as HTMLElement).tagName !== 'INPUT') {
        isSpacePressedRef.current = true;
        canvas.defaultCursor = 'grab';
        canvas.setCursor('grab');
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') || 
          ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        redo();
      }

      // Select All Objects on Canvas (Ctrl+A / Cmd+A)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        const isInput = (e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA' || (canvas.getActiveObject() as any)?.isEditing;
        if (!isInput) {
          e.preventDefault();
          if (!blockIfLockedRef.current(true)) selectAll();
          return;
        }
      }

      // Group Objects (Ctrl+G / Cmd+G)
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'g') {
        const isInput = (e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA' || (canvas.getActiveObject() as any)?.isEditing;
        if (!isInput) {
          e.preventDefault();
          groupSelected();
          return;
        }
      }

      // Ungroup Objects (Ctrl+Shift+G / Cmd+Shift+G)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'g') {
        const isInput = (e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA' || (canvas.getActiveObject() as any)?.isEditing;
        if (!isInput) {
          e.preventDefault();
          ungroupSelected();
          return;
        }
      }

      // Duplicate Objects (Ctrl+D / Cmd+D)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        if (!isInputFocused) {
          e.preventDefault();
          void duplicateSelectedRef.current();
          return;
        }
      }

      // Copy Selected Canvas Objects (Ctrl+C / Cmd+C)
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c') {
        if (!isInputFocused && canvas.getActiveObject()) {
          if (copySelectedRef.current()) {
            e.preventDefault();
            return;
          }
        }
      }

      // Cut Selected Canvas Objects (Ctrl+X / Cmd+X)
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'x') {
        if (!isInputFocused && canvas.getActiveObject() && !blockIfLockedRef.current(true)) {
          if (copySelectedRef.current()) {
            e.preventDefault();
            deleteSelected();
            return;
          }
        }
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !isInputFocused) {
        const activeObj = canvas.getActiveObject();
        if (activeObj && !(activeObj as any).isEditing) {
          e.preventDefault();
          deleteSelected();
        }
      }

      // Press Enter on a selected card/text object to start editing its label immediately
      if (e.key === 'Enter' && !isInputFocused && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const activeObj = canvas.getActiveObject();
        if (activeObj && beginInlineTextEdit(activeObj)) {
          e.preventDefault();
          return;
        }
      }

      // Viewport Fit / Reset Shortcuts
      if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault();
        resetZoomRef.current();
        return;
      }
      if (e.shiftKey && (e.key === '!' || e.key === '1')) {
        e.preventDefault();
        fitToContentRef.current();
        return;
      }

      // Excalidraw Single-Key Tool Shortcuts & Page Scroll / Nudge
      if (!isInputFocused) {
        const activeObj = canvas.getActiveObject();
        if (!activeObj) {
          // Canvas page scroll with Arrow keys / PageUp / PageDown / Home
          const scrollStep = e.shiftKey ? 180 : 60;
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            breakFollowModeRef.current();
            canvas.relativePan(new Point(0, scrollStep));
            setCanvasVpt([...canvas.viewportTransform]);
            broadcastViewportRef.current();
            return;
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            breakFollowModeRef.current();
            canvas.relativePan(new Point(0, -scrollStep));
            setCanvasVpt([...canvas.viewportTransform]);
            broadcastViewportRef.current();
            return;
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            breakFollowModeRef.current();
            canvas.relativePan(new Point(scrollStep, 0));
            setCanvasVpt([...canvas.viewportTransform]);
            broadcastViewportRef.current();
            return;
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            breakFollowModeRef.current();
            canvas.relativePan(new Point(-scrollStep, 0));
            setCanvasVpt([...canvas.viewportTransform]);
            broadcastViewportRef.current();
            return;
          } else if (e.key === 'PageUp') {
            e.preventDefault();
            breakFollowModeRef.current();
            canvas.relativePan(new Point(0, 300));
            setCanvasVpt([...canvas.viewportTransform]);
            broadcastViewportRef.current();
            return;
          } else if (e.key === 'PageDown') {
            e.preventDefault();
            breakFollowModeRef.current();
            canvas.relativePan(new Point(0, -300));
            setCanvasVpt([...canvas.viewportTransform]);
            broadcastViewportRef.current();
            return;
          } else if (e.key === 'Home') {
            e.preventDefault();
            breakFollowModeRef.current();
            resetZoomRef.current();
            broadcastViewportRef.current();
            return;
          }
        } else if (!(activeObj as any).isEditing) {
          // Object is selected: nudge object with arrow keys
          const nudge = e.shiftKey ? 10 : 2;
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeObj.set('top', (activeObj.top || 0) - nudge);
            activeObj.setCoords();
            canvas.requestRenderAll();
            updateSelectionStateRef.current();
            saveHistory();
            return;
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeObj.set('top', (activeObj.top || 0) + nudge);
            activeObj.setCoords();
            canvas.requestRenderAll();
            updateSelectionStateRef.current();
            saveHistory();
            return;
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            activeObj.set('left', (activeObj.left || 0) - nudge);
            activeObj.setCoords();
            canvas.requestRenderAll();
            updateSelectionStateRef.current();
            saveHistory();
            return;
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            activeObj.set('left', (activeObj.left || 0) + nudge);
            activeObj.setCoords();
            canvas.requestRenderAll();
            updateSelectionStateRef.current();
            saveHistory();
            return;
          }
        }
      }

      if (!isInputFocused && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (['r', 'o', 'd', 's', 'p', 'e', 't', 'a', 'f'].includes(k) && isEditLockedRef.current) {
          e.preventDefault();
          blockIfLockedRef.current(true);
          return;
        }
        if (k === 'v') setActiveTool(isEditLockedRef.current ? 'hand' : 'select');
        else if (k === 'h') setActiveTool('hand');
        else if (k === 'r') setActiveTool('rectangle');
        else if (k === 'o') setActiveTool('circle');
        else if (k === 'd') setActiveTool('diamond');
        else if (k === 's') setActiveTool('sticky');
        else if (k === 'p') setActiveTool('pencil');
        else if (k === 'e') setActiveTool('eraser');
        else if (k === 't') setActiveTool('text');
        else if (k === 'a') setActiveTool('arrow');
        else if (k === 'f') setActiveTool('frame');
        else if (k === 'l') setActiveTool('laser');
        else if (e.key === 'Escape') {
          if (useCanvasStore.getState().followingSocketId !== null) {
            useCanvasStore.getState().setFollowingSocketId(null);
          }
          if (activeToolRef.current === 'laser' || activeToolRef.current === 'eraser') {
            setActiveTool('select');
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressedRef.current = false;
        const currentTool = activeToolRef.current;
        canvas.defaultCursor =
          currentTool === 'hand' ? 'grab' : currentTool === 'select' ? 'default' : 'crosshair';
        canvas.setCursor(canvas.defaultCursor);
      }
    };

    // Clipboard Paste Listener (Ctrl+V Image Paste)
    const handlePaste = (e: ClipboardEvent) => {
      if (isEditLockedRef.current) return;
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.getAttribute('contenteditable') === 'true')
      ) {
        return;
      }
      const activeObj = canvas.getActiveObject();
      if (activeObj && (activeObj as any).isEditing) {
        return;
      }

      const clipboardMarker = e.clipboardData?.getData('text/plain') || '';
      if (
        clipboardMarker === 'collabspace:canvas-copy' &&
        clipboardRef.current &&
        clipboardRef.current.objects.length > 0
      ) {
        e.preventDefault();
        void pasteCopiedRef.current();
        return;
      }

      const items = e.clipboardData?.items;
      let pastedImage = false;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.indexOf('image') !== -1) {
            e.preventDefault();
            pastedImage = true;
            const file = item.getAsFile();
            if (!file) continue;

            const reader = new FileReader();
            reader.onload = (event) => {
              const dataUrl = event.target?.result as string;
              if (!dataUrl) return;
              const pastePos = lastMouseScenePointRef.current;
              addImageFromURLRef.current(dataUrl, pastePos?.x, pastePos?.y);
            };
            reader.readAsDataURL(file);
            break;
          }
        }
      }

      if (!pastedImage && clipboardRef.current && clipboardRef.current.objects.length > 0) {
        e.preventDefault();
        void pasteCopiedRef.current();
      }
    };

    // Drag-and-Drop Image Listener
    const container = containerRef.current;
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      if (blockIfLockedRef.current(true)) return;
      const dropPoint = canvas.getScenePoint ? canvas.getScenePoint(e) : (canvas as any).getPointer(e);
      let posX = dropPoint ? dropPoint.x : undefined;
      let posY = dropPoint ? dropPoint.y : undefined;

      // 1. Check if a Draw.io Library shape was dragged from ShapesPanel
      const shapeId = e.dataTransfer?.getData('application/collabspace-shape') as DrawioShapeId;
      if (shapeId) {
        addDrawioShapeRef.current(shapeId, posX, posY);
        return;
      }

      // 2. Otherwise check dropped files (images or saved CollabSpace .json exports)
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.name.toLowerCase().endsWith('.json') || file.type === 'application/json') {
          openJSONFileRef.current(file);
          return;
        }
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const dataUrl = event.target?.result as string;
            if (!dataUrl) return;
            addImageFromURLRef.current(dataUrl, posX, posY);
            if (posX !== undefined) posX += 25;
            if (posY !== undefined) posY += 25;
          };
          reader.readAsDataURL(file);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('paste', handlePaste);
    if (container) {
      container.addEventListener('dragover', handleDragOver);
      container.addEventListener('drop', handleDrop);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('paste', handlePaste);
      if (container) {
        container.removeEventListener('dragover', handleDragOver);
        container.removeEventListener('drop', handleDrop);
      }
      resizeObserver.disconnect();
      if (presentationAnimRef.current !== null) {
        cancelAnimationFrame(presentationAnimRef.current);
        presentationAnimRef.current = null;
      }
      socketService.onUserViewport = undefined;
      canvas.dispose();
      canvasRef.current = null;
      if (canvasEl.parentNode) {
        canvasEl.parentNode.removeChild(canvasEl);
      }
    };
  }, []);

  // When roughMode (Sketchy vs Architect) changes, clear rough caches & request fresh render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.getObjects().forEach((obj: any) => {
      obj.set('dirty', true);
      obj._roughDrawable = null;
      obj._roughDrawables = null;
      obj._roughCacheKey = null;
      if (obj.type === 'group') {
        (obj as Group).getObjects().forEach((child: any) => {
          child.set('dirty', true);
          child._roughDrawable = null;
          child._roughDrawables = null;
          child._roughCacheKey = null;
        });
      }
    });

    canvas.requestRenderAll();
  }, [roughMode]);

  // Enforce Read-Only Canvas Lock when 1-Hour Free Meeting Timer Expires OR Presentation Mode is active
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const locked = isEditLocked || isPresenting;
    if (locked) {
      const active = canvas.getActiveObject();
      if (active && (active as any).isEditing) {
        (active as any).exitEditing();
      }
      canvas.discardActiveObject();
      clearGuidelines(canvas);
      clearAnchorPoints(canvas);
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.defaultCursor = activeToolRef.current === 'laser' ? 'crosshair' : 'grab';
      canvas.setCursor(canvas.defaultCursor);
      canvas.getObjects().forEach((obj: any) => {
        obj.set({ selectable: false, evented: false });
      });
      setSelectedObject(null);
      if (activeToolRef.current !== 'hand' && activeToolRef.current !== 'laser') {
        setActiveTool('hand');
      }
      canvas.requestRenderAll();
    } else {
      canvas.getObjects().forEach((obj: any) => {
        if (!obj.isGuideline && !obj.isAnchorPoint) {
          obj.set({ selectable: true, evented: true });
        }
      });
      const switchedToSelect = activeToolRef.current === 'hand';
      if (switchedToSelect) {
        setActiveTool('select');
      }
      canvas.selection = switchedToSelect || activeToolRef.current === 'select';
      canvas.defaultCursor = 'default';
      canvas.setCursor('default');
      canvas.requestRenderAll();
    }
  }, [isEditLocked, isPresenting, setSelectedObject, setActiveTool]);

  // Sync tool mode changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Restore any unfinished drag-erase opacity highlights when switching away from Eraser
    if (activeTool !== 'eraser' && erasedPendingRef.current.size > 0) {
      erasedPendingRef.current.forEach((prevOpacity, obj) => {
        obj.set({ opacity: prevOpacity, dirty: true });
      });
      erasedPendingRef.current.clear();
      isErasingRef.current = false;
      canvas.requestRenderAll();
    }

    if (isEditLocked || isPresenting) {
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.defaultCursor = activeTool === 'laser' ? 'crosshair' : 'grab';
      canvas.hoverCursor = canvas.defaultCursor;
      canvas.setCursor(canvas.defaultCursor);
      return;
    }

    const isEraser = activeTool === 'eraser';
    const isSelectMode = activeTool === 'select';
    if (activeTool !== 'arrow') {
      clearAnchorPoints(canvas);
    }
    if (!isSelectMode) {
      canvas.discardActiveObject();
      setSelectedObject(null);
    }
    canvas.getObjects().forEach((obj: any) => {
      if (!obj.isGuideline && !obj.isAnchorPoint) {
        obj.set({ selectable: isSelectMode, evented: isSelectMode });
      }
    });

    if (activeTool === 'pencil') {
      canvas.isDrawingMode = true;
      if (canvas.freeDrawingBrush) {
        canvas.freeDrawingBrush.color = selectedStroke;
        canvas.freeDrawingBrush.width = strokeWidth;
      }
      canvas.selection = false;
      canvas.defaultCursor = 'crosshair';
      canvas.setCursor('crosshair');
    } else if (isEraser) {
      const eraserCursor =
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'%3E%3Ccircle cx='11' cy='11' r='8' fill='rgba(239,68,68,0.16)' stroke='%23ef4444' stroke-width='1.8'/%3E%3C/svg%3E\") 11 11, crosshair";
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.discardActiveObject();
      canvas.defaultCursor = eraserCursor;
      canvas.hoverCursor = eraserCursor;
      canvas.setCursor(eraserCursor);
      canvas.requestRenderAll();
    } else if (activeTool === 'hand') {
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.defaultCursor = 'grab';
      canvas.hoverCursor = 'grab';
      canvas.setCursor('grab');
    } else if (activeTool === 'laser') {
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.discardActiveObject();
      canvas.defaultCursor = 'crosshair';
      canvas.hoverCursor = 'crosshair';
      canvas.setCursor('crosshair');
      canvas.requestRenderAll();
    } else if (['rectangle', 'circle', 'diamond', 'sticky', 'arrow', 'text', 'frame'].includes(activeTool)) {
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.defaultCursor = 'crosshair';
      canvas.hoverCursor = 'crosshair';
      canvas.setCursor('crosshair');
    } else {
      canvas.isDrawingMode = false;
      canvas.selection = true;
      canvas.defaultCursor = 'default';
      canvas.hoverCursor = 'move';
      canvas.setCursor('default');
    }
  }, [activeTool, isEditLocked, isPresenting, selectedStroke, strokeWidth]);

  // Center coordinate calculator for newly added shapes
  const getCanvasCenter = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 400, y: 300 };
    const zoomVal = canvas.getZoom();
    const vpt = canvas.viewportTransform;
    const x = (-vpt[4] + canvas.getWidth() / 2) / zoomVal;
    const y = (-vpt[5] + canvas.getHeight() / 2) / zoomVal;
    return { x, y };
  }, []);

  // Creation Utilities
  const addRectangle = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCenter();
    const rect = new Rect({
      id: nanoid(8),
      left: x - 90,
      top: y - 55,
      originX: 'left',
      originY: 'top',
      width: 180,
      height: 110,
      fill: selectedFill,
      stroke: selectedStroke,
      strokeWidth: strokeWidth,
      rx: 6,
      ry: 6,
      strokeUniform: true,
    } as any);
    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.requestRenderAll();
    saveHistory();
    setActiveTool('select');
  }, [selectedFill, selectedStroke, strokeWidth, getCanvasCenter, saveHistory, setActiveTool]);

  const addCircle = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCenter();
    const circle = new Circle({
      id: nanoid(8),
      left: x - 65,
      top: y - 65,
      originX: 'left',
      originY: 'top',
      radius: 65,
      fill: selectedFill,
      stroke: selectedStroke,
      strokeWidth: strokeWidth,
      strokeUniform: true,
    } as any);
    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.requestRenderAll();
    saveHistory();
    setActiveTool('select');
  }, [selectedFill, selectedStroke, strokeWidth, getCanvasCenter, saveHistory, setActiveTool]);

  const addDiamond = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCenter();
    const w = 136;
    const h = 110;
    const points = [
      { x: w / 2, y: 0 },
      { x: w, y: h / 2 },
      { x: w / 2, y: h },
      { x: 0, y: h / 2 }
    ];
    const diamond = new Polygon(points, {
      id: nanoid(8),
      left: x - w / 2,
      top: y - h / 2,
      originX: 'left',
      originY: 'top',
      fill: selectedFill,
      stroke: selectedStroke,
      strokeWidth: strokeWidth,
      strokeUniform: true,
    } as any);
    canvas.add(diamond);
    canvas.setActiveObject(diamond);
    canvas.requestRenderAll();
    saveHistory();
    setActiveTool('select');
  }, [selectedFill, selectedStroke, strokeWidth, getCanvasCenter, saveHistory, setActiveTool]);

  const addDrawioShape = useCallback((shapeId: DrawioShapeId, dropX?: number, dropY?: number) => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const center = getCanvasCenter();
    const targetX = dropX !== undefined ? dropX : center.x;
    const targetY = dropY !== undefined ? dropY : center.y;

    const shape = createDrawioShape(shapeId, {
      x: targetX,
      y: targetY,
      fill: selectedFill,
      stroke: selectedStroke,
      strokeWidth: strokeWidth || 2,
    });

    canvas.add(shape);
    shape.setCoords();
    canvas.setActiveObject(shape);
    canvas.requestRenderAll();
    saveHistory();
    setHasObjects(canvas.getObjects().length > 0);
    setActiveTool('select');
  }, [selectedFill, selectedStroke, strokeWidth, getCanvasCenter, saveHistory, setHasObjects, setActiveTool]);
  addDrawioShapeRef.current = addDrawioShape;

  const addStickyNote = useCallback((initialText = 'Idea or task...') => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCenter();
    const width = 170;
    const height = 170;

    const background = new Rect({
      width,
      height,
      fill: selectedFill === 'transparent' ? '#fef08a' : selectedFill,
      rx: 6,
      ry: 6,
      shadow: new Shadow({
        color: 'rgba(0,0,0,0.2)',
        blur: 16,
        offsetX: 0,
        offsetY: 8
      })
    });

    const textbox = new Textbox(initialText, {
      left: 14,
      top: 14,
      width: width - 28,
      fontSize: 15,
      fontFamily: 'Plus Jakarta Sans',
      fill: '#1e293b',
      editable: true,
      cursorColor: '#6366f1'
    });

    const stickyGroup = new Group([background, textbox], {
      id: nanoid(8),
      left: x - width / 2,
      top: y - height / 2,
      subTargetCheck: true,
      isSticky: true,
    } as any);

    canvas.add(stickyGroup);
    canvas.setActiveObject(stickyGroup);
    canvas.requestRenderAll();
    saveHistory();
    setActiveTool('select');
  }, [selectedFill, getCanvasCenter, saveHistory, setActiveTool]);

  const addText = useCallback((initialText = '') => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCenter();
    const isDarkTheme = useCanvasStore.getState().theme === 'dark';
    const inlineText = new IText(initialText, {
      id: nanoid(8),
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      fontSize: 18,
      fontFamily: 'Plus Jakarta Sans',
      fill: isDarkTheme ? '#f8fafc' : '#1e293b',
      editable: true,
      hasBorders: false,
      hasControls: false,
      cursorColor: '#6366f1',
    } as any);
    canvas.add(inlineText);
    canvas.setActiveObject(inlineText);
    inlineText.enterEditing();
    canvas.requestRenderAll();
    setSelectedObject(null);
    setActiveTool('select');
  }, [getCanvasCenter, setActiveTool, setSelectedObject]);

  const addArrow = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getCanvasCenter();

    // Check if an object is actively selected to anchor from
    const active = canvas.getActiveObject();
    let startX = x - 90;
    let startY = y;
    let fromId: string | undefined;
    let fromAnchor: AnchorType | undefined;

    if (active && (active as any).id && !(active as any).isConnector) {
      fromId = (active as any).id;
      const anchors = getShapeAnchors(active);
      const rightAnchor = anchors.find((a) => a.type === 'right') || anchors[1];
      startX = rightAnchor.x;
      startY = rightAnchor.y;
      fromAnchor = 'right';
    } else {
      const nearStart = findNearestAnchor(x - 90, y, canvas);
      if (nearStart) {
        startX = nearStart.anchor.x;
        startY = nearStart.anchor.y;
        fromId = nearStart.shapeId;
        fromAnchor = nearStart.anchor.type;
      }
    }

    const nearEnd = findNearestAnchor(startX + 150, startY, canvas, fromId);
    const endX = nearEnd ? nearEnd.anchor.x : startX + 150;
    const endY = nearEnd ? nearEnd.anchor.y : startY;

    const connector = createSmartConnector({
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      fromId,
      toId: nearEnd?.shapeId,
      fromAnchor,
      toAnchor: nearEnd?.anchor.type,
      stroke: selectedStroke,
      strokeWidth: strokeWidth + 1,
    });

    canvas.add(connector);
    canvas.setActiveObject(connector);
    canvas.requestRenderAll();
    saveHistory();
    setActiveTool('select');
  }, [selectedStroke, strokeWidth, getCanvasCenter, saveHistory, setActiveTool]);

  const syncAddedObjects = useCallback((_objects?: FabricObject[]) => {
    if (!canvasRef.current) return;
    setHasObjects(canvasRef.current.getObjects().length > 0);
    saveHistory();
  }, [saveHistory, setHasObjects]);

  // Pre-built Starter Templates Injection
  const applyTemplate = useCallback((templateId: TemplateId) => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const created = injectTemplate(canvas, templateId);
    setActiveTool('select');
    syncAddedObjects(created);
    requestAnimationFrame(() => fitToContentRef.current(1));
  }, [syncAddedObjects, setActiveTool, blockIfLocked]);

  // One-click Tidy Up & Auto-alignment
  const tidyUp = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    tidyUpCanvasObjects(canvas, (obj) => {
      socketService.emitObjectModified((obj as any).toObject(['id', 'name', 'shadow', 'rx', 'ry']));
    });
    // Emit modified for any attached connectors as well
    const connectors = canvas.getObjects().filter((o: any) => o.isConnector);
    connectors.forEach((conn) => {
      socketService.emitObjectModified(
        (conn as any).toObject(['id', 'name', 'isConnector', 'fromId', 'toId', 'fromAnchor', 'toAnchor'])
      );
    });
    saveHistory();
  }, [saveHistory]);

  // Contextual styling actions (uniformly handles single shapes, Draw.io compound shapes, and multi-selections)
  const applyStyleToSelection = useCallback(
    (prop: 'fill' | 'stroke' | 'strokeWidth' | 'strokeDashArray', value: any) => {
      if (blockIfLocked()) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject();
      if (!active) return;

      if (active.type === 'activeselection') {
        const objects = (active as any).getObjects();
        objects.forEach((o: any) => {
          applyStylePropertyToObject(o, prop, value);
          socketService.emitObjectModified(o.toObject(CUSTOM_SERIALIZE_PROPS));
        });
        active.setCoords();
      } else {
        applyStylePropertyToObject(active, prop, value);
        socketService.emitObjectModified((active as any).toObject(CUSTOM_SERIALIZE_PROPS));
      }

      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
    },
    [saveHistory]
  );

  const changeSelectedFill = useCallback(
    (color: string) => applyStyleToSelection('fill', color),
    [applyStyleToSelection]
  );

  const changeSelectedStroke = useCallback(
    (color: string) => applyStyleToSelection('stroke', color),
    [applyStyleToSelection]
  );

  const changeSelectedStrokeWidth = useCallback(
    (width: number) => {
      applyStyleToSelection('strokeWidth', width);
      setStrokeWidth(width);
    },
    [applyStyleToSelection, setStrokeWidth]
  );

  const changeSelectedStrokeStyle = useCallback(
    (style: 'solid' | 'dashed' | 'dotted') => {
      const dash = style === 'dashed' ? [8, 8] : style === 'dotted' ? [3, 4] : null;
      applyStyleToSelection('strokeDashArray', dash);
    },
    [applyStyleToSelection]
  );

  const applyTextStyleToSelection = useCallback(
    (prop: 'fontSize' | 'fontFamily' | 'textAlign', value: number | string) => {
      if (blockIfLocked()) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject();
      if (!active) return;

      if (isTextObject(active)) {
        (active as any).set(prop, value);
      } else if (active.type === 'group') {
        const textInGroup = (active as Group).getObjects().find((o) => isTextObject(o));
        if (textInGroup) (textInGroup as any).set(prop, value);
      }
      active.set('dirty', true);
      active.setCoords();
      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
      socketService.emitObjectModified((active as any).toObject(CUSTOM_SERIALIZE_PROPS));
    },
    [saveHistory]
  );

  const changeSelectedFontSize = useCallback(
    (size: number) => applyTextStyleToSelection('fontSize', size),
    [applyTextStyleToSelection]
  );

  const changeSelectedFontFamily = useCallback(
    (family: string) => applyTextStyleToSelection('fontFamily', family),
    [applyTextStyleToSelection]
  );

  const changeSelectedTextAlign = useCallback(
    (align: 'left' | 'center' | 'right') => applyTextStyleToSelection('textAlign', align),
    [applyTextStyleToSelection]
  );

  const changeSelectedArrowCurvature = useCallback((isCurved: boolean, curvature = 50) => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active && (active as any).isConnector) {
      (active as any).isCurved = isCurved;
      (active as any).curvature = isCurved ? curvature : 0;
      (active as any).padding = Math.max(16, Math.abs((active as any).curvature) / 2 + 10);
      active.setCoords();
      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
      socketService.emitObjectModified(
        (active as any).toObject(['id', 'name', 'shadow', 'rx', 'ry', 'strokeDashArray', 'strokeWidth', 'isConnector', 'isCurved', 'curvature', 'arrowhead', 'fromId', 'toId', 'fromAnchor', 'toAnchor'])
      );
    }
  }, [saveHistory]);

  const changeSelectedArrowhead = useCallback((style: 'end' | 'both' | 'none') => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active && (active as any).isConnector) {
      (active as any).arrowhead = style;
      active.setCoords();
      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
      socketService.emitObjectModified(
        (active as any).toObject(['id', 'name', 'shadow', 'rx', 'ry', 'strokeDashArray', 'strokeWidth', 'isConnector', 'isCurved', 'curvature', 'arrowhead', 'fromId', 'toId', 'fromAnchor', 'toAnchor'])
      );
    }
  }, [saveHistory]);

  const deleteSelected = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;

    const targets: FabricObject[] =
      active.type === 'activeselection' ? [...(active as any).getObjects()] : [active];

    canvas.discardActiveObject();
    removeCanvasObjects(canvas, targets);
    canvas.requestRenderAll();
    setHasObjects(canvas.getObjects().length > 0);
    saveHistory();
    updateSelectionStateRef.current();
  }, [saveHistory, setHasObjects]);

  /** Serializes selected canvas object(s) in scene coordinates (preserves connector direction, curvature & arrowheads). */
  const serializeActiveSelection = useCallback((preserveSelection: boolean): Record<string, any>[] => {
    const canvas = canvasRef.current;
    if (!canvas) return [];
    const active = canvas.getActiveObject();
    if (!active) return [];

    if (active.type === 'activeselection') {
      const members = [...(active as ActiveSelection).getObjects()];
      if (members.length === 0) return [];
      // Discard ActiveSelection briefly so each member reports scene coords instead of group-relative offsets
      canvas.discardActiveObject();
      const serialized = members.map((o: any) => o.toObject(CUSTOM_SERIALIZE_PROPS));
      if (preserveSelection) {
        canvas.setActiveObject(new ActiveSelection(members, { canvas }));
      }
      return serialized;
    }

    return [(active as any).toObject(CUSTOM_SERIALIZE_PROPS)];
  }, []);

  /** Enlivens serialized payloads with fresh IDs, re-attaches arrowheads/controls, and adds them onto canvas. */
  const clonePayloadsOntoCanvas = useCallback(
    async (rawPayloads: Record<string, any>[], offsetX: number, offsetY: number) => {
      const canvas = canvasRef.current;
      if (!canvas || rawPayloads.length === 0) return;

      const nextPayloads = prepareImportedObjects(rawPayloads, () => nanoid(8));
      const newIds = new Set(nextPayloads.map((o) => o.id));

      nextPayloads.forEach((payload) => {
        if (typeof payload.left === 'number') payload.left += offsetX;
        if (typeof payload.top === 'number') payload.top += offsetY;
        // Detach connectors from original shapes unless the linked shape was copied in the same selection
        if (payload.fromId && !newIds.has(payload.fromId)) {
          delete payload.fromId;
          delete payload.fromAnchor;
        }
        if (payload.toId && !newIds.has(payload.toId)) {
          delete payload.toId;
          delete payload.toAnchor;
        }
      });

      const enlivened = await util.enlivenObjects(nextPayloads);
      if (enlivened.length === 0) return;

      const added: FabricObject[] = [];
      enlivened.forEach((item) => {
        prepareHydratedObject(item);
        canvas.add(item as FabricObject);
        if ((item as any).isFrame) {
          canvas.sendObjectToBack(item as FabricObject);
        }
        added.push(item as FabricObject);
      });

      canvas.discardActiveObject();
      if (added.length === 1) {
        canvas.setActiveObject(added[0]);
      } else {
        canvas.setActiveObject(new ActiveSelection(added, { canvas }));
      }
      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
    },
    [saveHistory]
  );

  const copySelected = useCallback((): boolean => {
    const serialized = serializeActiveSelection(true);
    if (serialized.length === 0) return false;
    clipboardRef.current = { objects: serialized, pasteCount: 0 };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText('collabspace:canvas-copy').catch(() => {
        // Fallback relies on internal clipboardRef when clipboard write is restricted
      });
    }
    return true;
  }, [serializeActiveSelection]);
  copySelectedRef.current = copySelected;

  const pasteCopied = useCallback(async () => {
    if (blockIfLocked()) return;
    const clip = clipboardRef.current;
    if (!clip || clip.objects.length === 0) return;
    clip.pasteCount += 1;
    const offset = 24 * clip.pasteCount;
    await clonePayloadsOntoCanvas(clip.objects, offset, offset);
  }, [blockIfLocked, clonePayloadsOntoCanvas]);
  pasteCopiedRef.current = pasteCopied;

  const duplicateSelected = useCallback(async () => {
    if (blockIfLocked()) return;
    const serialized = serializeActiveSelection(false);
    if (serialized.length === 0) return;
    await clonePayloadsOntoCanvas(serialized, 24, 24);
  }, [blockIfLocked, clonePayloadsOntoCanvas, serializeActiveSelection]);
  duplicateSelectedRef.current = duplicateSelected;

  // Group Multi-Selected Objects (Ctrl+G)
  const groupSelected = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || active.type !== 'activeselection') return;

    const activeSelection = active as ActiveSelection;
    const objects = [...activeSelection.getObjects()];
    if (objects.length < 2) return;

    canvas.discardActiveObject();
    objects.forEach((obj) => {
      canvas.remove(obj);
    });

    const groupId = nanoid(8);
    const group = new Group(objects, {
      id: groupId,
      subTargetCheck: true,
    } as any);

    canvas.add(group);
    canvas.setActiveObject(group);
    canvas.requestRenderAll();
    saveHistory();
    updateSelectionStateRef.current();
  }, [saveHistory]);

  // Ungroup Grouped Objects (Ctrl+Shift+G)
  const ungroupSelected = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || active.type !== 'group' || (active as any).isSticky) return;

    const group = active as Group;
    const objects = [...group.getObjects()];
    if (objects.length === 0) return;

    group.remove(...objects);
    canvas.remove(group);
    objects.forEach((obj) => {
      canvas.add(obj);
    });

    const sel = new ActiveSelection(objects, { canvas });
    canvas.setActiveObject(sel);
    canvas.requestRenderAll();
    saveHistory();
    updateSelectionStateRef.current();
  }, [saveHistory]);

  // Select All Objects on Canvas (Ctrl+A)
  const selectAll = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const objects = canvas.getObjects().filter((o: any) => !o.isGuideline && !o.isAnchorPoint && o.selectable !== false);
    if (objects.length === 0) return;

    if (objects.length === 1) {
      canvas.setActiveObject(objects[0]);
    } else {
      canvas.discardActiveObject();
      const sel = new ActiveSelection(objects, { canvas });
      canvas.setActiveObject(sel);
    }
    canvas.requestRenderAll();
    updateSelectionStateRef.current();
  }, []);

  // Toggle Hand-Drawn Sketchy style on Selected Object(s)
  const toggleSelectedRough = useCallback(() => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;

    if (active.type === 'activeselection') {
      const objects = (active as any).getObjects();
      objects.forEach((obj: any) => {
        const cur = obj.isRough ?? useCanvasStore.getState().roughMode;
        obj.isRough = !cur;
        obj._roughDrawable = null;
        obj._roughDrawables = null;
        obj._roughCacheKey = null;
        obj.set('dirty', true);
        if (obj.type === 'group') {
          obj.getObjects().forEach((child: any) => {
            child.isRough = !cur;
            child._roughDrawable = null;
            child._roughDrawables = null;
            child._roughCacheKey = null;
            child.set('dirty', true);
          });
        }
        socketService.emitObjectModified(
          obj.toObject([
            'id', 'name', 'shadow', 'rx', 'ry', 'strokeDashArray', 'strokeWidth',
            'fontSize', 'fontFamily', 'textAlign', 'isConnector', 'isCurved',
            'curvature', 'arrowhead', 'fromId', 'toId', 'fromAnchor', 'toAnchor', 'isRough'
          ])
        );
      });
      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
      return;
    }

    const currentRough = (active as any).isRough ?? useCanvasStore.getState().roughMode;
    const nextRough = !currentRough;
    (active as any).isRough = nextRough;
    (active as any)._roughDrawable = null;
    (active as any)._roughDrawables = null;
    (active as any)._roughCacheKey = null;
    active.set('dirty', true);
    if (active.type === 'group') {
      (active as Group).getObjects().forEach((child: any) => {
        child.isRough = nextRough;
        child._roughDrawable = null;
        child._roughDrawables = null;
        child._roughCacheKey = null;
        child.set('dirty', true);
      });
    }
    canvas.requestRenderAll();
    saveHistory();
    updateSelectionStateRef.current();
    socketService.emitObjectModified(
      (active as any).toObject([
        'id', 'name', 'shadow', 'rx', 'ry', 'strokeDashArray', 'strokeWidth',
        'fontSize', 'fontFamily', 'textAlign', 'isConnector', 'isCurved',
        'curvature', 'arrowhead', 'fromId', 'toId', 'fromAnchor', 'toAnchor', 'isRough'
      ])
    );
  }, [saveHistory]);

  // Viewport zoom helpers
  const zoomIn = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    breakFollowMode();
    let nextZoom = canvas.getZoom() * 1.2;
    if (nextZoom > 5) nextZoom = 5;
    const center = canvas.getCenterPoint();
    canvas.zoomToPoint(new Point(center.x, center.y), nextZoom);
    setZoom(Math.round(nextZoom * 100) / 100);
    setCanvasVpt([...canvas.viewportTransform]);
    broadcastViewport();
    if (canvas.getActiveObject()) {
      updateSelectionStateRef.current();
    }
  }, [setZoom, breakFollowMode, broadcastViewport]);

  const zoomOut = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    breakFollowMode();
    let nextZoom = canvas.getZoom() / 1.2;
    if (nextZoom < 0.1) nextZoom = 0.1;
    const center = canvas.getCenterPoint();
    canvas.zoomToPoint(new Point(center.x, center.y), nextZoom);
    setZoom(Math.round(nextZoom * 100) / 100);
    setCanvasVpt([...canvas.viewportTransform]);
    broadcastViewport();
    if (canvas.getActiveObject()) {
      updateSelectionStateRef.current();
    }
  }, [setZoom, breakFollowMode, broadcastViewport]);

  const resetZoom = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    breakFollowMode();
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    setZoom(1);
    setCanvasVpt([1, 0, 0, 1, 0, 0]);
    canvas.requestRenderAll();
    broadcastViewport();
    if (canvas.getActiveObject()) {
      updateSelectionStateRef.current();
    }
  }, [setZoom, breakFollowMode, broadcastViewport]);
  resetZoomRef.current = resetZoom;

  const panBy = useCallback((dx: number, dy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    breakFollowMode();
    canvas.relativePan(new Point(dx, dy));
    setCanvasVpt([...canvas.viewportTransform]);
    broadcastViewport();
    if (canvas.getActiveObject()) {
      updateSelectionStateRef.current();
    }
  }, [breakFollowMode, broadcastViewport]);

  const setViewportPos = useCallback((vptX: number, vptY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    breakFollowMode();
    const vpt = [...canvas.viewportTransform];
    vpt[4] = vptX;
    vpt[5] = vptY;
    canvas.setViewportTransform(vpt as [number, number, number, number, number, number]);
    setCanvasVpt([...vpt]);
    broadcastViewport();
    if (canvas.getActiveObject()) {
      updateSelectionStateRef.current();
    }
  }, [breakFollowMode, broadcastViewport]);

  const fitToContent = useCallback((maxFitZoom = 2) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const objects = canvas.getObjects().filter((o: any) => !o.isGuideline && !o.isAnchorPoint);
    if (objects.length === 0) {
      resetZoom();
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    objects.forEach((obj: any) => {
      const bound = obj.getBoundingRect ? obj.getBoundingRect() : null;
      if (bound) {
        if (bound.left < minX) minX = bound.left;
        if (bound.top < minY) minY = bound.top;
        if (bound.left + bound.width > maxX) maxX = bound.left + bound.width;
        if (bound.top + bound.height > maxY) maxY = bound.top + bound.height;
      } else {
        const width = obj.getScaledWidth ? obj.getScaledWidth() : (obj.width || 0);
        const height = obj.getScaledHeight ? obj.getScaledHeight() : (obj.height || 0);
        const leftEdge = obj.originX === 'center' ? (obj.left ?? 0) - width / 2 : (obj.left ?? 0);
        const topEdge = obj.originY === 'center' ? (obj.top ?? 0) - height / 2 : (obj.top ?? 0);
        if (leftEdge < minX) minX = leftEdge;
        if (topEdge < minY) minY = topEdge;
        if (leftEdge + width > maxX) maxX = leftEdge + width;
        if (topEdge + height > maxY) maxY = topEdge + height;
      }
    });

    const padding = 100;
    const contentW = Math.max(100, maxX - minX + padding * 2);
    const contentH = Math.max(100, maxY - minY + padding * 2);
    const canvasW = canvas.getWidth();
    const canvasH = canvas.getHeight();

    let fitZoom = Math.min(canvasW / contentW, canvasH / contentH);
    fitZoom = Math.max(0.1, Math.min(maxFitZoom, fitZoom));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const vptX = canvasW / 2 - centerX * fitZoom;
    const vptY = canvasH / 2 - centerY * fitZoom;

    canvas.setViewportTransform([fitZoom, 0, 0, fitZoom, vptX, vptY]);
    setZoom(Math.round(fitZoom * 100) / 100);
    setCanvasVpt([fitZoom, 0, 0, fitZoom, vptX, vptY]);
    canvas.requestRenderAll();
    if (canvas.getActiveObject()) {
      updateSelectionStateRef.current();
    }
  }, [resetZoom, setZoom]);
  fitToContentRef.current = fitToContent;

  // Dynamic Image Ingestion (Upload, Paste, Drag & Drop)
  const addImageFromURL = useCallback(async (dataUrl: string, x?: number, y?: number) => {
    if (blockIfLocked()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const center = getCanvasCenter();
    const targetX = x !== undefined ? x : center.x;
    const targetY = y !== undefined ? y : center.y;

    try {
      const optimizedUrl = await compressImageDataUrl(dataUrl);
      const img = await FabricImage.fromURL(optimizedUrl, { crossOrigin: 'anonymous' });
      if (!img) return;

      const maxW = 550;
      const maxH = 450;
      const origW = img.width || 400;
      const origH = img.height || 300;
      let scale = 1;
      if (origW > maxW || origH > maxH) {
        scale = Math.min(maxW / origW, maxH / origH);
      }

      const id = nanoid(8);
      img.set({
        id,
        left: targetX - (origW * scale) / 2,
        top: targetY - (origH * scale) / 2,
        scaleX: scale,
        scaleY: scale,
        cornerColor: '#6366f1',
        cornerStrokeColor: '#ffffff',
        cornerStyle: 'circle',
        borderColor: '#6366f1',
        borderDashArray: [4, 4],
        transparentCorners: false,
        cornerSize: 10,
      } as any);

      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.requestRenderAll();
      saveHistory();
      setHasObjects(true);
    } catch (err) {
      console.error('Failed to load image into canvas:', err);
    }
  }, [getCanvasCenter, saveHistory, setHasObjects]);
  addImageFromURLRef.current = addImageFromURL;

  // High-Resolution PNG Export
  const exportPNG = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    clearAnchorPoints(canvas);
    clearGuidelines(canvas);
    const dataURL = canvas.toDataURL({
      format: 'png',
      multiplier: 2,
    });
    const link = document.createElement('a');
    link.download = `collabspace-${(boardTitle || 'whiteboard').toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.png`;
    link.href = dataURL;
    link.click();
  }, [boardTitle]);

  // Lossless Vector SVG Export
  const exportSVG = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    clearAnchorPoints(canvas);
    clearGuidelines(canvas);
    const svgStr = canvas.toSVG();
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `collabspace-${(boardTitle || 'whiteboard').toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.svg`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }, [boardTitle]);

  // Copy PNG image directly to system clipboard
  const copyCanvasToClipboard = useCallback(async (): Promise<boolean> => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    try {
      clearAnchorPoints(canvas);
      clearGuidelines(canvas);
      const dataURL = canvas.toDataURL({ format: 'png', multiplier: 2 });
      const res = await fetch(dataURL);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      return true;
    } catch (err) {
      console.error('Failed to copy canvas image to clipboard:', err);
      return false;
    }
  }, []);

  // Lossless JSON Export
  const exportJSON = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    clearAnchorPoints(canvas);
    clearGuidelines(canvas);
    const jsonStr = JSON.stringify((canvas as any).toObject(CUSTOM_SERIALIZE_PROPS));
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `collabspace-${(boardTitle || 'whiteboard').toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }, [boardTitle]);

  // Open / Import Saved CollabSpace Project JSON
  const importJSONObjects = useCallback(
    async (
      rawObjects: Record<string, any>[],
      mode: 'replace' | 'merge' = 'replace'
    ): Promise<number> => {
      if (blockIfLocked()) return 0;
      const canvas = canvasRef.current;
      if (!canvas || rawObjects.length === 0) return 0;

      const prepared = prepareImportedObjects(rawObjects, () => nanoid(8));
      let enlivened: FabricObject[] = [];
      try {
        enlivened = (await util.enlivenObjects(prepared)) as FabricObject[];
      } catch (err) {
        console.error('Failed to import JSON objects:', err);
        useCanvasStore.getState().setPendingJsonImport({
          fileName: 'Project JSON',
          error: 'Some elements in this JSON file could not be loaded onto the canvas.',
        });
        return 0;
      }

      if (enlivened.length === 0) return 0;

      if (mode === 'replace') {
        const existing = canvas
          .getObjects()
          .filter((o: any) => !o.isGuideline && !o.isAnchorPoint);
        if (existing.length > 0) {
          withRemoteMutation(() => {
            canvas.discardActiveObject();
            canvas.remove(...existing);
          });
          socketService.emitCanvasClear();
        }
      }

      enlivened.forEach((item) => {
        prepareHydratedObject(item);
        canvas.add(item);
        if ((item as any).isFrame) {
          canvas.sendObjectToBack(item);
        }
      });

      canvas.requestRenderAll();
      setActiveTool('select');
      syncAddedObjects(enlivened);
      requestAnimationFrame(() => fitToContent(1));
      return enlivened.length;
    },
    [blockIfLocked, fitToContent, setActiveTool, syncAddedObjects, withRemoteMutation]
  );

  const openJSONFile = useCallback(
    (file: File) => {
      if (blockIfLocked()) return;
      if (file.size > 25 * 1024 * 1024) {
        useCanvasStore.getState().setPendingJsonImport({
          fileName: file.name,
          error: 'Please select a Project JSON file smaller than 25 MB.',
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseBoardJsonText(text);
        if (parsed.error !== undefined || !parsed.objects) {
          useCanvasStore.getState().setPendingJsonImport({
            fileName: file.name,
            error: parsed.error || 'Could not parse JSON elements.',
          });
          return;
        }

        const canvas = canvasRef.current;
        const existingCount = canvas
          ? canvas.getObjects().filter((o: any) => !o.isGuideline && !o.isAnchorPoint).length
          : 0;

        if (existingCount > 0) {
          useCanvasStore.getState().setPendingJsonImport({
            fileName: file.name,
            objects: parsed.objects,
          });
        } else {
          void importJSONObjects(parsed.objects, 'replace');
        }
      };
      reader.onerror = () => {
        useCanvasStore.getState().setPendingJsonImport({
          fileName: file.name,
          error: 'Unable to read the selected file.',
        });
      };
      reader.readAsText(file);
    },
    [blockIfLocked, importJSONObjects]
  );
  openJSONFileRef.current = openJSONFile;

  // Rename selected Presentation Slide Frame
  const renameSelectedFrame = useCallback(
    (newTitle: string) => {
      if (blockIfLocked()) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject() as any;
      if (!active || !active.isFrame) return;

      active.set({ frameTitle: newTitle.slice(0, 60), dirty: true });
      canvas.requestRenderAll();
      saveHistory();
      updateSelectionStateRef.current();
      socketService.emitObjectModified(active.toObject(CUSTOM_SERIALIZE_PROPS));
    },
    [blockIfLocked, saveHistory]
  );

  // Trigger inline text editing on the currently selected node/text
  const editSelectedText = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      beginInlineTextEditRef.current(active);
    }
  }, []);

  // Smooth Camera Animation for Presentation Slides
  const animateToSlide = useCallback(
    (requestedIndex: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const slides = getOrderedSlides(canvas);
      const store = useCanvasStore.getState();
      store.setPresentationSlides(
        slides.map((s) => ({ id: s.id, title: s.title, index: s.index, isFallback: s.isFallback }))
      );
      if (slides.length === 0) return;

      const clampedIndex = Math.max(0, Math.min(slides.length - 1, requestedIndex));
      const targetSlide = slides[clampedIndex];
      store.setCurrentSlideIndex(clampedIndex);

      if (store.isBroadcastPresenting) {
        socketService.emitPresentationUpdate({
          isPresenting: true,
          slideIndex: clampedIndex,
          frameId: targetSlide.isFallback ? undefined : targetSlide.id,
        });
      }

      if (presentationAnimRef.current !== null) {
        cancelAnimationFrame(presentationAnimRef.current);
        presentationAnimRef.current = null;
      }

      const screenW = canvas.getWidth();
      const screenH = canvas.getHeight();
      const target = computeFitViewport(targetSlide, screenW, screenH);

      const curVpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
      const startZoom = Math.max(0.1, curVpt[0] || 1);
      const startSceneCenterX = (screenW / 2 - curVpt[4]) / startZoom;
      const startSceneCenterY = (screenH / 2 - curVpt[5]) / startZoom;
      const endSceneCenterY = (screenH / 2 - target.vptY) / target.zoom;

      const durationMs = 360;
      const startTime = performance.now();

      const step = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - rawT, 3);

        const curZoom = startZoom * Math.pow(target.zoom / startZoom, eased);
        const curCenterX = startSceneCenterX + (target.sceneCenterX - startSceneCenterX) * eased;
        const curCenterY = startSceneCenterY + (endSceneCenterY - startSceneCenterY) * eased;
        const vptX = screenW / 2 - curCenterX * curZoom;
        const vptY = screenH / 2 - curCenterY * curZoom;

        canvas.setViewportTransform([curZoom, 0, 0, curZoom, vptX, vptY]);
        setCanvasVpt([curZoom, 0, 0, curZoom, vptX, vptY]);
        setZoom(Math.round(curZoom * 100) / 100);
        canvas.requestRenderAll();

        if (rawT < 1) {
          broadcastViewportRef.current();
          presentationAnimRef.current = requestAnimationFrame(step);
        } else {
          presentationAnimRef.current = null;
          socketService.emitViewportMove(
            Math.round(target.sceneCenterX * 10) / 10,
            Math.round(endSceneCenterY * 10) / 10,
            Math.round(target.zoom * 1000) / 1000
          );
        }
      };

      presentationAnimRef.current = requestAnimationFrame(step);
    },
    [setZoom]
  );

  const nextSlide = useCallback(() => {
    const cur = useCanvasStore.getState().currentSlideIndex;
    animateToSlide(cur + 1);
  }, [animateToSlide]);

  const prevSlide = useCallback(() => {
    const cur = useCanvasStore.getState().currentSlideIndex;
    animateToSlide(cur - 1);
  }, [animateToSlide]);

  const startPresentation = useCallback(
    (frameIdOrIndex?: string | number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const slides = getOrderedSlides(canvas);
      let startIdx = 0;
      if (typeof frameIdOrIndex === 'number') {
        startIdx = frameIdOrIndex;
      } else if (typeof frameIdOrIndex === 'string') {
        const found = slides.findIndex((s) => s.id === frameIdOrIndex);
        if (found >= 0) startIdx = found;
      }

      const store = useCanvasStore.getState();
      store.setFollowingSocketId(null);
      store.setIsShapesPanelOpen(false);
      store.setIsPresenting(true);
      setActiveTool('hand');
      requestAnimationFrame(() => animateToSlide(startIdx));
    },
    [animateToSlide, setActiveTool]
  );

  const stopPresentation = useCallback(() => {
    if (presentationAnimRef.current !== null) {
      cancelAnimationFrame(presentationAnimRef.current);
      presentationAnimRef.current = null;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    const store = useCanvasStore.getState();
    store.setIsPresenting(false);
    if (store.isBroadcastPresenting) {
      socketService.emitPresentationUpdate({ isPresenting: false });
    }
  }, []);

  const setBroadcastPresenting = useCallback((enabled: boolean) => {
    const store = useCanvasStore.getState();
    store.setIsBroadcastPresenting(enabled);
    if (!store.isPresenting) return;
    if (enabled) {
      const slides = getOrderedSlides(canvasRef.current);
      const slide = slides[store.currentSlideIndex];
      socketService.emitPresentationUpdate({
        isPresenting: true,
        slideIndex: store.currentSlideIndex,
        frameId: slide?.isFallback ? undefined : slide?.id,
      });
      broadcastViewportRef.current();
    } else {
      socketService.emitPresentationUpdate({ isPresenting: false });
    }
  }, []);

  nextSlideRef.current = nextSlide;
  prevSlideRef.current = prevSlide;
  stopPresentationRef.current = stopPresentation;

  return {
    canvasRef,
    canvasVpt,
    addRectangle,
    addCircle,
    addDiamond,
    addDrawioShape,
    addStickyNote,
    addText,
    addArrow,
    addImageFromURL,
    changeSelectedFill,
    changeSelectedStroke,
    changeSelectedStrokeWidth,
    changeSelectedStrokeStyle,
    changeSelectedFontSize,
    changeSelectedFontFamily,
    changeSelectedTextAlign,
    changeSelectedArrowCurvature,
    changeSelectedArrowhead,
    renameSelectedFrame,
    editSelectedText,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    selectAll,
    toggleSelectedRough,
    zoomIn,
    zoomOut,
    resetZoom,
    fitToContent,
    panBy,
    setViewportPos,
    undo,
    redo,
    exportPNG,
    exportSVG,
    exportJSON,
    importJSONObjects,
    openJSONFile,
    copyCanvasToClipboard,
    tidyUp,
    applyTemplate,
    syncAddedObjects,
    startPresentation,
    stopPresentation,
    animateToSlide,
    nextSlide,
    prevSlide,
    setBroadcastPresenting,
  };
}
