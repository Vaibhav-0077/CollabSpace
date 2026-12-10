import type { Canvas } from 'fabric';

export interface SceneBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SlideSummary extends SceneBounds {
  id: string;
  title: string;
  index: number;
  isFallback?: boolean;
}

export function getObjectSceneBounds(obj: any): SceneBounds {
  const bound = obj?.getBoundingRect ? obj.getBoundingRect() : null;
  if (bound && Number.isFinite(bound.left) && Number.isFinite(bound.top)) {
    return {
      left: bound.left,
      top: bound.top,
      width: Math.max(1, bound.width || 0),
      height: Math.max(1, bound.height || 0),
    };
  }
  const width = obj?.getScaledWidth ? obj.getScaledWidth() : obj?.width || 1;
  const height = obj?.getScaledHeight ? obj.getScaledHeight() : obj?.height || 1;
  const left = obj?.originX === 'center' ? (obj?.left ?? 0) - width / 2 : (obj?.left ?? 0);
  const top = obj?.originY === 'center' ? (obj?.top ?? 0) - height / 2 : (obj?.top ?? 0);
  return { left, top, width: Math.max(1, width), height: Math.max(1, height) };
}

export function computeObjectsBoundingBox(objects: any[]): SceneBounds | null {
  if (!objects || objects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const obj of objects) {
    const b = getObjectSceneBounds(obj);
    if (b.left < minX) minX = b.left;
    if (b.top < minY) minY = b.top;
    if (b.left + b.width > maxX) maxX = b.left + b.width;
    if (b.top + b.height > maxY) maxY = b.top + b.height;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return {
    left: minX,
    top: minY,
    width: Math.max(100, maxX - minX),
    height: Math.max(100, maxY - minY),
  };
}

/**
 * Extracts ordered presentation slides from Frame objects on the canvas,
 * falling back to the full diagram bounding box if no Frames have been created.
 */
export function getOrderedSlides(canvas: Canvas | null): SlideSummary[] {
  if (!canvas) return [];

  const allObjects = canvas
    .getObjects()
    .filter((o: any) => !o.isGuideline && !o.isAnchorPoint && !o._isDrawingPreview);

  const frames = allObjects.filter((o: any) => o.isFrame);

  if (frames.length > 0) {
    const descriptors = frames.map((f: any, rawIdx: number) => {
      const bounds = getObjectSceneBounds(f);
      return {
        id: f.id || `frame-${rawIdx}`,
        title: (typeof f.frameTitle === 'string' && f.frameTitle.trim()) || `Slide ${rawIdx + 1}`,
        ...bounds,
      };
    });

    descriptors.sort((a, b) => {
      if (Math.abs(a.top - b.top) > 120) return a.top - b.top;
      return a.left - b.left;
    });

    return descriptors.map((d, index) => ({
      ...d,
      index,
    }));
  }

  const fallbackBounds = computeObjectsBoundingBox(allObjects) || {
    left: -480,
    top: -270,
    width: 960,
    height: 540,
  };

  return [
    {
      id: '__overview__',
      title: allObjects.length > 0 ? 'Full Board Overview' : 'Blank Slide',
      index: 0,
      ...fallbackBounds,
      isFallback: true,
    },
  ];
}

export function computeFitViewport(
  bounds: SceneBounds,
  screenW: number,
  screenH: number,
  padding = 56,
  maxZoom = 2,
  bottomReservedPx = 68
): { zoom: number; vptX: number; vptY: number; sceneCenterX: number; sceneCenterY: number } {
  const usableW = Math.max(200, screenW - padding * 2);
  const usableH = Math.max(200, screenH - padding * 2 - bottomReservedPx);
  const rawZoom = Math.min(usableW / Math.max(1, bounds.width), usableH / Math.max(1, bounds.height));
  const zoom = Math.max(0.1, Math.min(maxZoom, rawZoom));

  const sceneCenterX = bounds.left + bounds.width / 2;
  const sceneCenterY = bounds.top + bounds.height / 2;

  const targetScreenCenterY = (screenH - bottomReservedPx) / 2;
  const vptX = screenW / 2 - sceneCenterX * zoom;
  const vptY = targetScreenCenterY - sceneCenterY * zoom;

  return { zoom, vptX, vptY, sceneCenterX, sceneCenterY };
}

/**
 * Draws crisp slide number / title pill headers above each Frame while in editing mode.
 */
export function drawFrameHeaderOverlay(canvas: Canvas, isPresenting: boolean) {
  if (isPresenting) return;
  const ctx = canvas.getContext();
  if (!ctx) return;

  const allObjects = canvas
    .getObjects()
    .filter((o: any) => o.isFrame && !o.isGuideline && !o.isAnchorPoint);
  if (allObjects.length === 0) return;

  const sorted = allObjects
    .map((f: any, rawIdx: number) => ({
      obj: f,
      title: (typeof f.frameTitle === 'string' && f.frameTitle.trim()) || `Slide ${rawIdx + 1}`,
      bounds: getObjectSceneBounds(f),
    }))
    .sort((a, b) => {
      if (Math.abs(a.bounds.top - b.bounds.top) > 120) return a.bounds.top - b.bounds.top;
      return a.bounds.left - b.bounds.left;
    });

  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
  const zoom = vpt[0] || 1;
  const isActive = (target: any) => canvas.getActiveObject() === target;

  ctx.save();
  ctx.font = '600 11px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textBaseline = 'middle';

  sorted.forEach((item, idx) => {
    const sx = item.bounds.left * zoom + vpt[4];
    const sy = item.bounds.top * zoom + vpt[5];
    const label = `${idx + 1}. ${item.title}`;
    const textW = ctx.measureText(label).width;
    const pillW = textW + 16;
    const pillH = 22;
    const pillX = sx;
    const pillY = sy - pillH - 6;

    if (
      pillX + pillW < 0 ||
      pillY + pillH < 0 ||
      pillX > canvas.getWidth() ||
      pillY > canvas.getHeight()
    ) {
      return;
    }

    const active = isActive(item.obj);
    ctx.fillStyle = active ? '#4f46e5' : 'rgba(99, 102, 241, 0.92)';
    ctx.beginPath();
    if (typeof (ctx as any).roundRect === 'function') {
      (ctx as any).roundRect(pillX, pillY, pillW, pillH, 6);
    } else {
      ctx.rect(pillX, pillY, pillW, pillH);
    }
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, pillX + 8, pillY + pillH / 2 + 0.5);
  });

  ctx.restore();
}
