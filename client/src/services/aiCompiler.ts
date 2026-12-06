import {
  Canvas,
  Rect,
  Circle,
  Polygon,
  Textbox,
  IText,
  Group,
  type FabricObject,
} from 'fabric';
import { nanoid } from 'nanoid';
import { API_BASE_URL } from './authService';
import { useCanvasStore } from '../store/canvasStore';
import {
  createSmartConnector,
  getShapeAnchors,
  type AnchorType,
} from '../utils/connectors';
import { createDrawioShape, type DrawioShapeId } from '../utils/shapeLibrary';
import { TECH_ICON_BY_ID } from '../utils/techIcons';

export interface NodeSpec {
  id: string;
  label: string;
  kind: string;
  layer: number;
  order?: number;
  tone?: 'indigo' | 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';
}

export interface EdgeSpec {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramTopology {
  title: string;
  direction: 'LR' | 'TB';
  nodes: NodeSpec[];
  edges: EdgeSpec[];
}

const TONE_PALETTE: Record<string, { fill: string; stroke: string; text: string }> = {
  indigo: { fill: '#e0e7ff', stroke: '#6366f1', text: '#1e1b4b' },
  sky: { fill: '#bae6fd', stroke: '#0284c7', text: '#0c4a6e' },
  emerald: { fill: '#bbf7d0', stroke: '#10b981', text: '#064e3b' },
  amber: { fill: '#fed7aa', stroke: '#f59e0b', text: '#78350f' },
  violet: { fill: '#e9d5ff', stroke: '#8b5cf6', text: '#3b0764' },
  rose: { fill: '#fbcfe8', stroke: '#ec4899', text: '#831843' },
  slate: { fill: '#e2e8f0', stroke: '#475569', text: '#0f172a' },
};

/**
 * Local fallback compiler used only if the server AI endpoint is unconfigured or offline
 */
export function parsePromptToTopology(prompt: string): DiagramTopology {
  const p = prompt.toLowerCase();

  if (p.includes('kanban') || p.includes('board') || p.includes('todo')) {
    return {
      title: 'Kanban Workflow',
      direction: 'LR',
      nodes: [
        { id: '1', label: 'Backlog\n• Research\n• API spec', kind: 'rect', layer: 0, order: 0, tone: 'amber' },
        { id: '2', label: 'In Progress\n• Auth flow\n• Canvas sync', kind: 'rect', layer: 1, order: 0, tone: 'sky' },
        { id: '3', label: 'Code Review\n• Unit tests\n• Lint check', kind: 'rect', layer: 2, order: 0, tone: 'violet' },
        { id: '4', label: 'Done\n• Deployed', kind: 'rect', layer: 3, order: 0, tone: 'emerald' },
      ],
      edges: [
        { from: '1', to: '2' },
        { from: '2', to: '3' },
        { from: '3', to: '4' },
      ],
    };
  }

  if (p.includes('decision') || p.includes('onboard') || p.includes('auth') || p.includes('login')) {
    return {
      title: 'Authentication Decision Flow',
      direction: 'TB',
      nodes: [
        { id: '1', label: 'User Registration', kind: 'terminator', layer: 0, order: 0, tone: 'sky' },
        { id: '2', label: 'Valid Email?', kind: 'diamond', layer: 1, order: 0, tone: 'amber' },
        { id: '3', label: 'Open Workspace', kind: 'rect', layer: 2, order: 0, tone: 'emerald' },
        { id: '4', label: 'Show Error Prompt', kind: 'rect', layer: 2, order: 1, tone: 'rose' },
      ],
      edges: [
        { from: '1', to: '2' },
        { from: '2', to: '3', label: 'Yes' },
        { from: '2', to: '4', label: 'No' },
      ],
    };
  }

  return {
    title: 'Full-Stack Web Architecture',
    direction: 'LR',
    nodes: [
      { id: '1', label: 'React Client', kind: 'tech-react', layer: 0, order: 0, tone: 'sky' },
      { id: '2', label: 'Node.js API', kind: 'tech-nodejs', layer: 1, order: 0, tone: 'emerald' },
      { id: '3', label: 'Redis Cache', kind: 'tech-redis', layer: 2, order: 0, tone: 'rose' },
      { id: '4', label: 'MongoDB', kind: 'tech-mongodb', layer: 2, order: 1, tone: 'emerald' },
    ],
    edges: [
      { from: '1', to: '2', label: 'HTTPS' },
      { from: '2', to: '3', label: 'Cache' },
      { from: '2', to: '4', label: 'Persist' },
    ],
  };
}

/**
 * Calls the backend Gemini AI endpoint and falls back cleanly only if unconfigured/offline.
 */
export async function generateDiagramFromPrompt(prompt: string): Promise<{
  topology: DiagramTopology;
  source: 'gemini' | 'fallback';
  model?: string;
}> {
  const token = useCanvasStore.getState().authToken;
  try {
    const res = await fetch(`${API_BASE_URL}/api/ai/diagram`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ prompt }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.topology) {
      return {
        topology: data.topology as DiagramTopology,
        source: 'gemini',
        model: data.model,
      };
    }

    if (res.status === 503 || data?.code === 'AI_NOT_CONFIGURED') {
      return {
        topology: parsePromptToTopology(prompt),
        source: 'fallback',
      };
    }

    throw new Error(data?.error || `AI generation failed (${res.status})`);
  } catch (err: any) {
    if (err instanceof TypeError) {
      // Network offline / server unreachable -> graceful local template fallback
      return {
        topology: parsePromptToTopology(prompt),
        source: 'fallback',
      };
    }
    throw err;
  }
}

const DRAWIO_ICON_KINDS = new Set<string>([
  'user-actor',
  'user-profile',
  'user-team',
  'user-admin',
  'cloud',
  'database',
  'server',
  'queue',
  'browser',
  'mobile',
  'document',
  'hexagon',
  'parallelogram',
]);

function buildDiagramNode(
  spec: NodeSpec,
  x: number,
  y: number,
  isDarkTheme: boolean
): { nodeObj: FabricObject; extraLabel?: FabricObject } {
  const palette = TONE_PALETTE[spec.tone || 'indigo'] || TONE_PALETTE.indigo;

  // 1. Official Tech Architecture Card (Node.js, Python, React, MongoDB, Docker, etc.)
  if (spec.kind in TECH_ICON_BY_ID) {
    const card = createDrawioShape(spec.kind as DrawioShapeId, {
      x,
      y,
      stroke: palette.stroke,
      strokeWidth: 2,
    }) as Group;

    const innerText = card.getObjects().find((child) => child.type === 'textbox') as
      | Textbox
      | undefined;
    if (innerText) {
      innerText.set({
        text: spec.label,
        fontSize: spec.label.length > 16 ? 11.5 : 13,
      });
    }
    card.setCoords();
    return { nodeObj: card };
  }

  // 2. Named Draw.io vector shapes (Cloud, Database, Server, Users, Browser, etc.)
  if (DRAWIO_ICON_KINDS.has(spec.kind)) {
    const shapeObj = createDrawioShape(spec.kind as DrawioShapeId, {
      x,
      y,
      fill: palette.fill,
      stroke: palette.stroke,
      strokeWidth: 2,
    });
    const bound = shapeObj.getBoundingRect();
    const caption = new IText(spec.label, {
      id: nanoid(8),
      left: x,
      top: y + bound.height / 2 + 16,
      originX: 'center',
      originY: 'center',
      fontSize: 12.5,
      fontWeight: '600',
      fontFamily: 'Plus Jakarta Sans',
      fill: isDarkTheme ? '#f8fafc' : '#0f172a',
    } as any);
    return { nodeObj: shapeObj, extraLabel: caption };
  }

  // 3. Flowchart Decision Diamond
  if (spec.kind === 'diamond') {
    const size = 122;
    const diamond = new Polygon(
      [
        { x: size / 2, y: 0 },
        { x: size, y: size / 2 },
        { x: size / 2, y: size },
        { x: 0, y: size / 2 },
      ],
      {
        id: nanoid(8),
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        fill: palette.fill,
        stroke: palette.stroke,
        strokeWidth: 2,
      } as any
    );

    const text = new Textbox(spec.label, {
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: 92,
      fontSize: 12,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: palette.text,
      textAlign: 'center',
      preserveFill: true,
    } as any);

    const group = new Group([diamond, text], {
      id: nanoid(8),
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      isCompoundShape: true,
      subTargetCheck: true,
    } as any);
    group.setCoords();
    return { nodeObj: group };
  }

  // 4. Start / End Terminator Pill
  if (spec.kind === 'terminator') {
    const pill = new Rect({
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: 176,
      height: 54,
      rx: 27,
      ry: 27,
      fill: palette.fill,
      stroke: palette.stroke,
      strokeWidth: 2,
    } as any);

    const text = new Textbox(spec.label, {
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: 148,
      fontSize: 13,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: palette.text,
      textAlign: 'center',
      preserveFill: true,
    } as any);

    const group = new Group([pill, text], {
      id: nanoid(8),
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      isCompoundShape: true,
      subTargetCheck: true,
    } as any);
    group.setCoords();
    return { nodeObj: group };
  }

  // 5. Circle Node
  if (spec.kind === 'circle') {
    const circle = new Circle({
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      radius: 52,
      fill: palette.fill,
      stroke: palette.stroke,
      strokeWidth: 2,
    } as any);

    const text = new Textbox(spec.label, {
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: 82,
      fontSize: 12.5,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: palette.text,
      textAlign: 'center',
      preserveFill: true,
    } as any);

    const group = new Group([circle, text], {
      id: nanoid(8),
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      isCompoundShape: true,
      subTargetCheck: true,
    } as any);
    group.setCoords();
    return { nodeObj: group };
  }

  // 6. Standard Rounded Process Box ('rect' / 'process' / fallback)
  const boxWidth = 184;
  const boxHeight = 82;
  const rect = new Rect({
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: boxWidth,
    height: boxHeight,
    rx: 11,
    ry: 11,
    fill: palette.fill,
    stroke: palette.stroke,
    strokeWidth: 2,
  } as any);

  const text = new Textbox(spec.label, {
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: boxWidth - 24,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Plus Jakarta Sans',
    fill: palette.text,
    textAlign: 'center',
    preserveFill: true,
  } as any);

  const group = new Group([rect, text], {
    id: nanoid(8),
    left: x,
    top: y,
    originX: 'center',
    originY: 'center',
    isCompoundShape: true,
    subTargetCheck: true,
    shadow: {
      color: 'rgba(0,0,0,0.12)',
      blur: 14,
      offsetX: 0,
      offsetY: 5,
    },
  } as any);
  group.setCoords();
  return { nodeObj: group };
}

export function compileAndInjectDiagram(canvas: Canvas, topology: DiagramTopology): FabricObject[] {
  const zoom = canvas.getZoom();
  const vpt = canvas.viewportTransform;
  const centerX = (-vpt[4] + canvas.getWidth() / 2) / zoom;
  const centerY = (-vpt[5] + canvas.getHeight() / 2) / zoom;
  const isDarkTheme = useCanvasStore.getState().theme === 'dark';

  // Group nodes cleanly by layer & order so multi-branch topologies never overlap
  const layerBuckets = new Map<number, NodeSpec[]>();
  for (const node of topology.nodes) {
    const layer = Number.isFinite(node.layer) ? node.layer : 0;
    const list = layerBuckets.get(layer) || [];
    list.push(node);
    layerBuckets.set(layer, list);
  }

  const sortedLayers = Array.from(layerBuckets.keys()).sort((a, b) => a - b);
  const numLayers = Math.max(1, sortedLayers.length);

  const createdObjects: FabricObject[] = [];
  const placedNodes = new Map<string, { obj: FabricObject; x: number; y: number }>();

  let minY = Infinity;

  sortedLayers.forEach((layerKey, layerIdx) => {
    const bucket = (layerBuckets.get(layerKey) || []).sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0)
    );
    const count = bucket.length;

    bucket.forEach((nodeSpec, itemIdx) => {
      let x = centerX;
      let y = centerY;

      if (topology.direction === 'TB') {
        const tierSpacingY = 175;
        const itemSpacingX = 240;
        x = centerX - ((count - 1) * itemSpacingX) / 2 + itemIdx * itemSpacingX;
        y = centerY - ((numLayers - 1) * tierSpacingY) / 2 + layerIdx * tierSpacingY;
      } else {
        const tierSpacingX = 250;
        const itemSpacingY = 165;
        x = centerX - ((numLayers - 1) * tierSpacingX) / 2 + layerIdx * tierSpacingX;
        y = centerY - ((count - 1) * itemSpacingY) / 2 + itemIdx * itemSpacingY;
      }

      minY = Math.min(minY, y);

      const { nodeObj, extraLabel } = buildDiagramNode(nodeSpec, x, y, isDarkTheme);
      canvas.add(nodeObj);
      nodeObj.setCoords();
      createdObjects.push(nodeObj);
      placedNodes.set(nodeSpec.id, { obj: nodeObj, x, y });

      if (extraLabel) {
        canvas.add(extraLabel);
        extraLabel.setCoords();
        createdObjects.push(extraLabel);
      }
    });
  });

  // Add Diagram Title cleanly above the layout
  if (topology.title && Number.isFinite(minY)) {
    const heading = new IText(topology.title, {
      id: nanoid(8),
      left: centerX,
      top: minY - 96,
      originX: 'center',
      originY: 'center',
      fontSize: 18,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: isDarkTheme ? '#e2e8f0' : '#0f172a',
    } as any);
    canvas.add(heading);
    heading.setCoords();
    createdObjects.push(heading);
  }

  // Create magnetic smart connectors between connected nodes
  topology.edges.forEach((edge) => {
    const fromEntry = placedNodes.get(edge.from);
    const toEntry = placedNodes.get(edge.to);
    if (!fromEntry || !toEntry) return;

    const dx = toEntry.x - fromEntry.x;
    const dy = toEntry.y - fromEntry.y;

    let fromAnchor: AnchorType;
    let toAnchor: AnchorType;
    if (Math.abs(dx) >= Math.abs(dy)) {
      fromAnchor = dx >= 0 ? 'right' : 'left';
      toAnchor = dx >= 0 ? 'left' : 'right';
    } else {
      fromAnchor = dy >= 0 ? 'bottom' : 'top';
      toAnchor = dy >= 0 ? 'top' : 'bottom';
    }

    const fromAnchors = getShapeAnchors(fromEntry.obj);
    const toAnchors = getShapeAnchors(toEntry.obj);
    const p1 = fromAnchors.find((a) => a.type === fromAnchor) || fromAnchors[1];
    const p2 = toAnchors.find((a) => a.type === toAnchor) || toAnchors[3];

    const connector = createSmartConnector({
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      fromId: (fromEntry.obj as any).id,
      toId: (toEntry.obj as any).id,
      fromAnchor,
      toAnchor,
      stroke: '#818cf8',
      strokeWidth: 2,
      arrowhead: 'end',
    });

    canvas.add(connector);
    connector.setCoords();
    createdObjects.push(connector);

    if (edge.label) {
      const edgeText = new IText(edge.label, {
        id: nanoid(8),
        left: (p1.x + p2.x) / 2,
        top: (p1.y + p2.y) / 2 - 12,
        originX: 'center',
        originY: 'center',
        fontSize: 11,
        fontWeight: '600',
        fontFamily: 'Plus Jakarta Sans',
        fill: isDarkTheme ? '#cbd5e1' : '#334155',
      } as any);
      canvas.add(edgeText);
      edgeText.setCoords();
      createdObjects.push(edgeText);
    }
  });

  canvas.discardActiveObject();
  canvas.requestRenderAll();
  return createdObjects;
}
