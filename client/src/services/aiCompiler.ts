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
  sublabel?: string;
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

export interface ZoneSpec {
  id: string;
  title: string;
  layers: number[];
  tone?: 'indigo' | 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';
}

export interface DiagramTopology {
  title: string;
  direction: 'LR' | 'TB';
  zones?: ZoneSpec[];
  nodes: NodeSpec[];
  edges: EdgeSpec[];
}

const TONE_PALETTE: Record<
  string,
  { fill: string; stroke: string; text: string; zoneFill: string; zoneStroke: string }
> = {
  indigo: {
    fill: '#e0e7ff',
    stroke: '#6366f1',
    text: '#1e1b4b',
    zoneFill: 'rgba(99, 102, 241, 0.06)',
    zoneStroke: 'rgba(99, 102, 241, 0.42)',
  },
  sky: {
    fill: '#bae6fd',
    stroke: '#0284c7',
    text: '#0c4a6e',
    zoneFill: 'rgba(56, 189, 248, 0.06)',
    zoneStroke: 'rgba(56, 189, 248, 0.42)',
  },
  emerald: {
    fill: '#bbf7d0',
    stroke: '#10b981',
    text: '#064e3b',
    zoneFill: 'rgba(16, 185, 129, 0.06)',
    zoneStroke: 'rgba(16, 185, 129, 0.42)',
  },
  amber: {
    fill: '#fed7aa',
    stroke: '#f59e0b',
    text: '#78350f',
    zoneFill: 'rgba(245, 158, 11, 0.06)',
    zoneStroke: 'rgba(245, 158, 11, 0.42)',
  },
  violet: {
    fill: '#e9d5ff',
    stroke: '#8b5cf6',
    text: '#3b0764',
    zoneFill: 'rgba(139, 92, 246, 0.06)',
    zoneStroke: 'rgba(139, 92, 246, 0.42)',
  },
  rose: {
    fill: '#fbcfe8',
    stroke: '#ec4899',
    text: '#831843',
    zoneFill: 'rgba(236, 72, 153, 0.06)',
    zoneStroke: 'rgba(236, 72, 153, 0.42)',
  },
  slate: {
    fill: '#e2e8f0',
    stroke: '#475569',
    text: '#0f172a',
    zoneFill: 'rgba(148, 163, 184, 0.06)',
    zoneStroke: 'rgba(148, 163, 184, 0.42)',
  },
};

/**
 * Medium-level local fallback compiler used only if Gemini AI is unconfigured or offline
 */
export function parsePromptToTopology(prompt: string): DiagramTopology {
  const p = prompt.toLowerCase();

  if (/\b(chatgpt|llm|gpt|transformer|chatbot|rag|openai|ai)\b/.test(p)) {
    return {
      title: 'How ChatGPT / LLM Inference Works',
      direction: 'LR',
      zones: [
        { id: 'z1', title: 'USER & INPUT PREP', layers: [0, 1], tone: 'sky' },
        { id: 'z2', title: 'TRANSFORMER ENGINE', layers: [2, 3], tone: 'violet' },
        { id: 'z3', title: 'SAFETY & STREAMING', layers: [4], tone: 'emerald' },
      ],
      nodes: [
        { id: '1', label: 'User Prompt', sublabel: 'Web Chat UI Input', kind: 'user-profile', layer: 0, order: 0, tone: 'sky' },
        { id: '2', label: 'Chat API Gateway', sublabel: 'Auth & Context History', kind: 'browser', layer: 0, order: 1, tone: 'indigo' },
        { id: '3', label: 'Tokenizer', sublabel: 'BPE Subword Tokens', kind: 'rect', layer: 1, order: 0, tone: 'amber' },
        { id: '4', label: 'Safety Moderation', sublabel: 'Input Policy Filter', kind: 'user-admin', layer: 1, order: 1, tone: 'rose' },
        { id: '5', label: 'Token Embeddings', sublabel: 'Vectors + Pos Encoding', kind: 'hexagon', layer: 2, order: 0, tone: 'violet' },
        { id: '6', label: 'Self-Attention', sublabel: 'Multi-Head Context', kind: 'tech-pytorch', layer: 2, order: 1, tone: 'indigo' },
        { id: '7', label: 'Transformer Layers', sublabel: 'Feed-Forward & KV Cache', kind: 'server', layer: 3, order: 0, tone: 'violet' },
        { id: '8', label: 'Next-Token Sampling', sublabel: 'Softmax + Temperature', kind: 'rect', layer: 3, order: 1, tone: 'amber' },
        { id: '9', label: 'Output Guardrails', sublabel: 'RLHF & Policy Check', kind: 'user-admin', layer: 4, order: 0, tone: 'emerald' },
        { id: '10', label: 'Streaming Response', sublabel: 'SSE Token-by-Token UI', kind: 'terminator', layer: 4, order: 1, tone: 'emerald' },
      ],
      edges: [
        { from: '1', to: '2', label: 'Send Prompt' },
        { from: '2', to: '3', label: 'Encode Text' },
        { from: '2', to: '4', label: 'Check Safety' },
        { from: '3', to: '5', label: 'Token IDs' },
        { from: '4', to: '5', label: 'Allowed' },
        { from: '5', to: '6', label: 'Vectors' },
        { from: '6', to: '7', label: 'Deep Pass' },
        { from: '7', to: '8', label: 'Logits' },
        { from: '8', to: '7', label: 'Autoregressive Loop' },
        { from: '8', to: '9', label: 'Decode Token' },
        { from: '9', to: '10', label: 'Stream Chunk' },
      ],
    };
  }

  if (p.includes('kanban') || p.includes('board') || p.includes('todo')) {
    return {
      title: 'Agile Sprint Board Workflow',
      direction: 'LR',
      zones: [
        { id: 'z1', title: 'PLANNING', layers: [0], tone: 'amber' },
        { id: 'z2', title: 'EXECUTION & QA', layers: [1, 2], tone: 'sky' },
        { id: 'z3', title: 'RELEASE', layers: [3], tone: 'emerald' },
      ],
      nodes: [
        { id: '1', label: 'Product Backlog', sublabel: 'User Stories & Specs', kind: 'rect', layer: 0, order: 0, tone: 'amber' },
        { id: '2', label: 'Sprint Ready', sublabel: 'Estimated & Prioritized', kind: 'rect', layer: 0, order: 1, tone: 'amber' },
        { id: '3', label: 'Frontend Tasks', sublabel: 'React UI & State', kind: 'tech-react', layer: 1, order: 0, tone: 'sky' },
        { id: '4', label: 'Backend APIs', sublabel: 'Node.js & Schemas', kind: 'tech-nodejs', layer: 1, order: 1, tone: 'emerald' },
        { id: '5', label: 'Automated Tests', sublabel: 'Unit & Integration', kind: 'tech-jest', layer: 2, order: 0, tone: 'violet' },
        { id: '6', label: 'PR Code Review', sublabel: 'Peer Approval', kind: 'user-team', layer: 2, order: 1, tone: 'indigo' },
        { id: '7', label: 'Container Build', sublabel: 'Docker Image CI', kind: 'tech-docker', layer: 3, order: 0, tone: 'sky' },
        { id: '8', label: 'Live Release', sublabel: 'Production Rollout', kind: 'terminator', layer: 3, order: 1, tone: 'emerald' },
      ],
      edges: [
        { from: '1', to: '2', label: 'Groom' },
        { from: '2', to: '3', label: 'Assign' },
        { from: '2', to: '4', label: 'Assign' },
        { from: '3', to: '5', label: 'Verify' },
        { from: '4', to: '5', label: 'Verify' },
        { from: '5', to: '6', label: 'Pass' },
        { from: '6', to: '7', label: 'Merge' },
        { from: '7', to: '8', label: 'Deploy' },
      ],
    };
  }

  if (p.includes('decision') || p.includes('onboard') || p.includes('auth') || p.includes('login')) {
    return {
      title: 'Authentication & Security Decision Flow',
      direction: 'TB',
      zones: [
        { id: 'z1', title: 'CLIENT REQUEST', layers: [0, 1], tone: 'sky' },
        { id: 'z2', title: 'VERIFICATION & 2FA', layers: [2, 3], tone: 'amber' },
        { id: 'z3', title: 'SESSION & ACCESS', layers: [4], tone: 'emerald' },
      ],
      nodes: [
        { id: '1', label: 'Start Sign In', sublabel: 'Open /login route', kind: 'terminator', layer: 0, order: 0, tone: 'sky' },
        { id: '2', label: 'Enter Credentials', sublabel: 'Email + Password', kind: 'browser', layer: 1, order: 0, tone: 'indigo' },
        { id: '3', label: 'Valid Password?', sublabel: 'Verify scrypt hash', kind: 'diamond', layer: 2, order: 0, tone: 'amber' },
        { id: '4', label: 'Lockout Check', sublabel: 'Log Failed Attempt', kind: 'rect', layer: 2, order: 1, tone: 'rose' },
        { id: '5', label: 'MFA Enabled?', sublabel: 'Check User Policy', kind: 'diamond', layer: 3, order: 0, tone: 'violet' },
        { id: '6', label: 'Verify OTP', sublabel: '6-digit TOTP', kind: 'rect', layer: 3, order: 1, tone: 'amber' },
        { id: '7', label: 'Issue Auth Token', sublabel: 'Signed HMAC Session', kind: 'user-admin', layer: 4, order: 0, tone: 'emerald' },
        { id: '8', label: 'Load Workspace', sublabel: 'Hydrate MongoDB State', kind: 'tech-mongodb', layer: 4, order: 1, tone: 'emerald' },
      ],
      edges: [
        { from: '1', to: '2', label: 'Submit' },
        { from: '2', to: '3', label: 'POST /login' },
        { from: '3', to: '4', label: 'No' },
        { from: '4', to: '2', label: 'Retry' },
        { from: '3', to: '5', label: 'Yes' },
        { from: '5', to: '6', label: 'Yes' },
        { from: '5', to: '7', label: 'No' },
        { from: '6', to: '7', label: 'Verified' },
        { from: '7', to: '8', label: 'Authorize' },
      ],
    };
  }

  return {
    title: 'Scalable Full-Stack System Architecture',
    direction: 'LR',
    zones: [
      { id: 'z1', title: 'CLIENT & EDGE', layers: [0, 1], tone: 'sky' },
      { id: 'z2', title: 'MICROSERVICES', layers: [2], tone: 'indigo' },
      { id: 'z3', title: 'CACHE & QUEUE', layers: [3], tone: 'amber' },
      { id: 'z4', title: 'DATA & INFRA', layers: [4], tone: 'emerald' },
    ],
    nodes: [
      { id: '1', label: 'React Web App', sublabel: 'SPA & Live Canvas', kind: 'tech-react', layer: 0, order: 0, tone: 'sky' },
      { id: '2', label: 'Mobile Client', sublabel: 'iOS & Android', kind: 'mobile', layer: 0, order: 1, tone: 'sky' },
      { id: '3', label: 'Cloudflare Edge', sublabel: 'CDN, WAF & TLS', kind: 'tech-cloudflare', layer: 1, order: 0, tone: 'amber' },
      { id: '4', label: 'NGINX Gateway', sublabel: 'Routing & Rate Limit', kind: 'tech-nginx', layer: 1, order: 1, tone: 'emerald' },
      { id: '5', label: 'Auth Service', sublabel: 'JWT & RBAC Policy', kind: 'user-admin', layer: 2, order: 0, tone: 'violet' },
      { id: '6', label: 'Core Node API', sublabel: 'REST & Socket.IO', kind: 'tech-nodejs', layer: 2, order: 1, tone: 'emerald' },
      { id: '7', label: 'Redis Cache', sublabel: 'Sessions & Pub/Sub', kind: 'tech-redis', layer: 3, order: 0, tone: 'rose' },
      { id: '8', label: 'Kafka Event Bus', sublabel: 'Async Event Streams', kind: 'tech-kafka', layer: 3, order: 1, tone: 'amber' },
      { id: '9', label: 'MongoDB Cluster', sublabel: 'Primary Document DB', kind: 'tech-mongodb', layer: 4, order: 0, tone: 'emerald' },
      { id: '10', label: 'Docker Workers', sublabel: 'Autoscaled Jobs', kind: 'tech-docker', layer: 4, order: 1, tone: 'sky' },
    ],
    edges: [
      { from: '1', to: '3', label: 'HTTPS' },
      { from: '2', to: '3', label: 'HTTPS' },
      { from: '3', to: '4', label: 'Forward' },
      { from: '4', to: '5', label: 'Verify' },
      { from: '4', to: '6', label: 'Proxy' },
      { from: '6', to: '7', label: 'Cache Lookup' },
      { from: '6', to: '8', label: 'Emit Event' },
      { from: '6', to: '9', label: 'Persist' },
      { from: '8', to: '10', label: 'Consume' },
      { from: '10', to: '9', label: 'Write Batch' },
    ],
  };
}

async function requestAIDiagramOnce(prompt: string, token: string | null) {
  const res = await fetch(`${API_BASE_URL}/api/ai/diagram`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ prompt }),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

/**
 * Calls the backend Gemini AI endpoint with automatic retry on transient spikes/fetch hiccups
 * and falls back cleanly when AI is unconfigured/unavailable.
 */
export async function generateDiagramFromPrompt(prompt: string): Promise<{
  topology: DiagramTopology;
  source: 'gemini' | 'fallback';
  model?: string;
}> {
  const token = useCanvasStore.getState().authToken;
  try {
    let { res, data } = await requestAIDiagramOnce(prompt, token);

    // Retry once automatically on transient high-demand (429/503) or gateway timeout (502/504)
    if (!res.ok && [429, 502, 503, 504].includes(res.status) && data?.code !== 'AI_NOT_CONFIGURED') {
      await new Promise((r) => setTimeout(r, 800));
      ({ res, data } = await requestAIDiagramOnce(prompt, token));
    }

    if (res.ok && data?.topology) {
      return {
        topology: data.topology as DiagramTopology,
        source: 'gemini',
        model: data.model,
      };
    }

    if (res.status === 503 || res.status === 504 || data?.code === 'AI_NOT_CONFIGURED') {
      return {
        topology: parsePromptToTopology(prompt),
        source: 'fallback',
      };
    }

    throw new Error(data?.error || `AI generation failed (${res.status})`);
  } catch (err: any) {
    if (err instanceof TypeError || String(err?.message || '').toLowerCase().includes('fetch')) {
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
): { nodeObj: FabricObject; extraLabels: FabricObject[] } {
  const palette = TONE_PALETTE[spec.tone || 'indigo'] || TONE_PALETTE.indigo;
  const sub = spec.sublabel?.trim();

  // 1. Official Tech Architecture Card (Node.js, Python, React, MongoDB, Docker, etc.)
  if (spec.kind in TECH_ICON_BY_ID) {
    const card = createDrawioShape(spec.kind as DrawioShapeId, {
      x,
      y,
      stroke: palette.stroke,
      strokeWidth: 2,
      label: spec.label,
      sublabel: sub,
    });
    card.setCoords();
    return { nodeObj: card, extraLabels: [] };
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
    const extraLabels: FabricObject[] = [];

    const caption = new IText(spec.label, {
      id: nanoid(8),
      left: x,
      top: y + bound.height / 2 + 15,
      originX: 'center',
      originY: 'center',
      fontSize: 12.5,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: isDarkTheme ? '#f8fafc' : '#0f172a',
      objectCaching: false,
    } as any);
    extraLabels.push(caption);

    if (sub) {
      const subCaption = new IText(sub, {
        id: nanoid(8),
        left: x,
        top: y + bound.height / 2 + 31,
        originX: 'center',
        originY: 'center',
        fontSize: 10.5,
        fontWeight: '500',
        fontFamily: 'Plus Jakarta Sans',
        fill: isDarkTheme ? '#94a3b8' : '#475569',
        objectCaching: false,
      } as any);
      extraLabels.push(subCaption);
    }

    return { nodeObj: shapeObj, extraLabels };
  }

  // 3. Flowchart Decision Diamond
  if (spec.kind === 'diamond') {
    const size = sub ? 136 : 122;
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

    const displayLabel = sub ? `${spec.label}\n${sub}` : spec.label;
    const text = new Textbox(displayLabel, {
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: size - 32,
      fontSize: sub ? 11 : 12,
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
    return { nodeObj: group, extraLabels: [] };
  }

  // 4. Start / End Terminator Pill
  if (spec.kind === 'terminator') {
    const pillH = sub ? 64 : 54;
    const pill = new Rect({
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: 184,
      height: pillH,
      rx: pillH / 2,
      ry: pillH / 2,
      fill: palette.fill,
      stroke: palette.stroke,
      strokeWidth: 2,
    } as any);

    const children: FabricObject[] = [pill];
    children.push(
      new Textbox(spec.label, {
        id: nanoid(8),
        left: 0,
        top: sub ? -8 : 0,
        originX: 'center',
        originY: 'center',
        width: 152,
        fontSize: 13,
        fontWeight: '700',
        fontFamily: 'Plus Jakarta Sans',
        fill: palette.text,
        textAlign: 'center',
        preserveFill: true,
      } as any)
    );
    if (sub) {
      children.push(
        new Textbox(sub, {
          id: nanoid(8),
          left: 0,
          top: 11,
          originX: 'center',
          originY: 'center',
          width: 152,
          fontSize: 10.5,
          fontWeight: '500',
          fontFamily: 'Plus Jakarta Sans',
          fill: palette.text,
          opacity: 0.78,
          textAlign: 'center',
          preserveFill: true,
        } as any)
      );
    }

    const group = new Group(children, {
      id: nanoid(8),
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      isCompoundShape: true,
      subTargetCheck: true,
    } as any);
    group.setCoords();
    return { nodeObj: group, extraLabels: [] };
  }

  // 5. Circle Node
  if (spec.kind === 'circle') {
    const r = sub ? 58 : 52;
    const circle = new Circle({
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      radius: r,
      fill: palette.fill,
      stroke: palette.stroke,
      strokeWidth: 2,
    } as any);

    const displayLabel = sub ? `${spec.label}\n${sub}` : spec.label;
    const text = new Textbox(displayLabel, {
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width: r * 1.55,
      fontSize: sub ? 11.5 : 12.5,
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
    return { nodeObj: group, extraLabels: [] };
  }

  // 6. Rounded Process Box ('rect' / 'process' / fallback)
  const boxWidth = 196;
  const boxHeight = sub ? 90 : 78;
  const rect = new Rect({
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: boxWidth,
    height: boxHeight,
    rx: 12,
    ry: 12,
    fill: palette.fill,
    stroke: palette.stroke,
    strokeWidth: 2,
  } as any);

  const children: FabricObject[] = [rect];
  children.push(
    new Textbox(spec.label, {
      id: nanoid(8),
      left: 0,
      top: sub ? -11 : 0,
      originX: 'center',
      originY: 'center',
      width: boxWidth - 24,
      fontSize: 13.5,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: palette.text,
      textAlign: 'center',
      preserveFill: true,
    } as any)
  );
  if (sub) {
    children.push(
      new Textbox(sub, {
        id: nanoid(8),
        left: 0,
        top: 15,
        originX: 'center',
        originY: 'center',
        width: boxWidth - 26,
        fontSize: 11,
        fontWeight: '500',
        fontFamily: 'Plus Jakarta Sans',
        fill: palette.text,
        opacity: 0.78,
        textAlign: 'center',
        preserveFill: true,
      } as any)
    );
  }

  const group = new Group(children, {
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
  return { nodeObj: group, extraLabels: [] };
}

interface PlacedEntry {
  spec: NodeSpec;
  layerIdx: number;
  orderIdx: number;
  obj: FabricObject;
  extras: FabricObject[];
  x: number;
  y: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Returns true if a quadratic Bezier connector curve intersects any unrelated node card. */
function doesCurveHitObstacle(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  curvature: number,
  fromId: string,
  toId: string,
  placedList: PlacedEntry[],
  padding = 8
): boolean {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const cpX = mx + (-dy / len) * curvature;
  const cpY = my + (dx / len) * curvature;

  for (let i = 1; i <= 15; i++) {
    const t = 0.06 + (i / 16) * 0.88;
    const u = 1 - t;
    const bx = u * u * p1.x + 2 * u * t * cpX + t * t * p2.x;
    const by = u * u * p1.y + 2 * u * t * cpY + t * t * p2.y;

    for (const entry of placedList) {
      if (entry.spec.id === fromId || entry.spec.id === toId) continue;
      if (
        bx >= entry.minX - padding &&
        bx <= entry.maxX + padding &&
        by >= entry.minY - padding &&
        by <= entry.maxY + padding
      ) {
        return true;
      }
    }
  }
  return false;
}

/** Picks the tightest quadratic Bezier curvature that clears intermediate cards, or null if blocked. */
function findCollisionFreeCurvature(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  fromId: string,
  toId: string,
  placedList: PlacedEntry[],
  preferredSign: 1 | -1,
  magnitudes: number[],
  allowOpposite = true
): number | null {
  const candidates: number[] = [];
  for (const mag of magnitudes) {
    candidates.push(mag === 0 ? 0 : preferredSign * mag);
    if (mag !== 0 && allowOpposite) {
      candidates.push(-preferredSign * mag);
    }
  }

  for (const cand of candidates) {
    if (!doesCurveHitObstacle(p1, p2, cand, fromId, toId, placedList)) {
      return cand;
    }
  }
  return null;
}

/** Splits a zone's layer list into disjoint contiguous index runs so zones never overlap. */
function buildDisjointZoneRuns(
  zones: ZoneSpec[],
  layerIndexByKey: Map<number, number>
): Array<{ zone: ZoneSpec; layerKeys: number[] }> {
  const claimed = new Set<number>();
  const runs: Array<{ zone: ZoneSpec; layerKeys: number[] }> = [];

  for (const zone of zones) {
    const valid = Array.from(new Set(zone.layers))
      .filter((layer) => layerIndexByKey.has(layer) && !claimed.has(layer))
      .sort((a, b) => (layerIndexByKey.get(a) ?? 0) - (layerIndexByKey.get(b) ?? 0));

    if (valid.length === 0) continue;
    valid.forEach((layer) => claimed.add(layer));

    let currentRun: number[] = [valid[0]];
    for (let i = 1; i < valid.length; i++) {
      const prevIdx = layerIndexByKey.get(valid[i - 1])!;
      const currIdx = layerIndexByKey.get(valid[i])!;
      if (currIdx === prevIdx + 1) {
        currentRun.push(valid[i]);
      } else {
        runs.push({ zone, layerKeys: currentRun });
        currentRun = [valid[i]];
      }
    }
    runs.push({ zone, layerKeys: currentRun });
  }

  return runs;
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
  const layerIndexByKey = new Map(sortedLayers.map((key, idx) => [key, idx]));
  const numLayers = Math.max(1, sortedLayers.length);

  const placedList: PlacedEntry[] = [];
  const placedById = new Map<string, PlacedEntry>();
  let globalMinY = Infinity;

  // Compute node geometry cleanly before building zones so zones wrap actual bounds
  sortedLayers.forEach((layerKey, layerIdx) => {
    const bucket = (layerBuckets.get(layerKey) || []).sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0)
    );
    const count = bucket.length;

    bucket.forEach((nodeSpec, itemIdx) => {
      let x = centerX;
      let y = centerY;

      if (topology.direction === 'TB') {
        const tierSpacingY = 225;
        const itemSpacingX = 260;
        x = centerX - ((count - 1) * itemSpacingX) / 2 + itemIdx * itemSpacingX;
        y = centerY - ((numLayers - 1) * tierSpacingY) / 2 + layerIdx * tierSpacingY;
      } else {
        const tierSpacingX = 300;
        const itemSpacingY = 188;
        x = centerX - ((numLayers - 1) * tierSpacingX) / 2 + layerIdx * tierSpacingX;
        y = centerY - ((count - 1) * itemSpacingY) / 2 + itemIdx * itemSpacingY;
      }

      const { nodeObj, extraLabels } = buildDiagramNode(nodeSpec, x, y, isDarkTheme);
      nodeObj.setCoords();
      const bound = nodeObj.getBoundingRect();
      let minX = bound.left;
      let minY = bound.top;
      let maxX = bound.left + bound.width;
      let maxY = bound.top + bound.height;

      extraLabels.forEach((lbl) => {
        lbl.setCoords();
        const lb = lbl.getBoundingRect();
        minX = Math.min(minX, lb.left);
        minY = Math.min(minY, lb.top);
        maxX = Math.max(maxX, lb.left + lb.width);
        maxY = Math.max(maxY, lb.top + lb.height);
      });

      const entry: PlacedEntry = {
        spec: nodeSpec,
        layerIdx,
        orderIdx: itemIdx,
        obj: nodeObj,
        extras: extraLabels,
        x,
        y,
        minX,
        minY,
        maxX,
        maxY,
      };

      globalMinY = Math.min(globalMinY, entry.minY);
      placedList.push(entry);
      placedById.set(nodeSpec.id, entry);
    });
  });

  const createdObjects: FabricObject[] = [];

  // 1. Add Background Architecture Zones FIRST so they stay behind nodes & arrows
  if (topology.zones && topology.zones.length > 0) {
    const zoneRuns = buildDisjointZoneRuns(topology.zones, layerIndexByKey);
    zoneRuns.forEach(({ zone, layerKeys }, runIdx) => {
      const layerSet = new Set(layerKeys);
      const members = placedList.filter((entry) => layerSet.has(entry.spec.layer));
      if (members.length === 0) return;

      const zMinX = Math.min(...members.map((m) => m.minX)) - 24;
      const zMaxX = Math.max(...members.map((m) => m.maxX)) + 24;
      const zMinY = Math.min(...members.map((m) => m.minY)) - 44;
      const zMaxY = Math.max(...members.map((m) => m.maxY)) + 22;

      const zPalette = TONE_PALETTE[zone.tone || 'indigo'] || TONE_PALETTE.indigo;
      const zoneW = Math.max(180, zMaxX - zMinX);
      const zoneH = Math.max(120, zMaxY - zMinY);
      const zoneCx = (zMinX + zMaxX) / 2;
      const zoneCy = (zMinY + zMaxY) / 2;

      globalMinY = Math.min(globalMinY, zMinY);

      const zoneRect = new Rect({
        id: nanoid(8),
        left: zoneCx,
        top: zoneCy,
        originX: 'center',
        originY: 'center',
        width: zoneW,
        height: zoneH,
        rx: 14,
        ry: 14,
        fill: zPalette.zoneFill,
        stroke: zPalette.zoneStroke,
        strokeWidth: 1.5,
        strokeDashArray: [7, 5],
        isRough: false,
      } as any);
      canvas.add(zoneRect);
      zoneRect.setCoords();
      createdObjects.push(zoneRect);

      const headerTitle =
        runIdx > 0 && zoneRuns.some((r, idx) => idx < runIdx && r.zone.id === zone.id)
          ? `${zone.title.toUpperCase()} (${runIdx + 1})`
          : zone.title.toUpperCase();

      const zoneHeader = new IText(headerTitle, {
        id: nanoid(8),
        left: zMinX + 14,
        top: zMinY + 15,
        originX: 'left',
        originY: 'center',
        fontSize: 10.5,
        fontWeight: '700',
        fontFamily: 'Plus Jakarta Sans',
        charSpacing: 55,
        fill: zPalette.stroke,
        objectCaching: false,
      } as any);
      if ((zoneHeader.width || 0) > zoneW - 28) {
        zoneHeader.set({ fontSize: 9.5, charSpacing: 20 });
      }
      canvas.add(zoneHeader);
      zoneHeader.setCoords();
      createdObjects.push(zoneHeader);
    });
  }

  // 2. Add Diagram Title cleanly above zones/nodes
  if (topology.title && Number.isFinite(globalMinY)) {
    const heading = new IText(topology.title, {
      id: nanoid(8),
      left: centerX,
      top: globalMinY - 38,
      originX: 'center',
      originY: 'center',
      fontSize: 20,
      fontWeight: '700',
      fontFamily: 'Plus Jakarta Sans',
      fill: isDarkTheme ? '#f8fafc' : '#0f172a',
      objectCaching: false,
    } as any);
    canvas.add(heading);
    heading.setCoords();
    createdObjects.push(heading);
  }

  // 3. Add Nodes & Captions on top of Zones
  placedList.forEach((entry) => {
    canvas.add(entry.obj);
    entry.obj.setCoords();
    createdObjects.push(entry.obj);

    entry.extras.forEach((lbl) => {
      canvas.add(lbl);
      lbl.setCoords();
      createdObjects.push(lbl);
    });
  });

  // 4. Add Magnetic Smart Connectors & Midpoint Labels
  topology.edges.forEach((edge, idx) => {
    const fromEntry = placedById.get(edge.from);
    const toEntry = placedById.get(edge.to);
    if (!fromEntry || !toEntry || fromEntry === toEntry) return;

    const dx = toEntry.x - fromEntry.x;
    const dy = toEntry.y - fromEntry.y;
    const layerJump = Math.abs(toEntry.layerIdx - fromEntry.layerIdx);
    const isBackward = toEntry.layerIdx < fromEntry.layerIdx;
    const isSameLayer = toEntry.layerIdx === fromEntry.layerIdx;

    let fromAnchor: AnchorType;
    let toAnchor: AnchorType;

    if (isBackward) {
      if (topology.direction === 'TB') {
        const goRight = dx >= 0;
        fromAnchor = goRight ? 'right' : 'left';
        toAnchor = goRight ? 'right' : 'left';
      } else {
        fromAnchor = 'bottom';
        toAnchor = 'bottom';
      }
    } else if (isSameLayer) {
      if (topology.direction === 'TB') {
        fromAnchor = dx >= 0 ? 'right' : 'left';
        toAnchor = dx >= 0 ? 'left' : 'right';
      } else {
        fromAnchor = dy >= 0 ? 'bottom' : 'top';
        toAnchor = dy >= 0 ? 'top' : 'bottom';
      }
    } else if (topology.direction === 'TB') {
      fromAnchor = 'bottom';
      toAnchor = 'top';
    } else {
      fromAnchor = 'right';
      toAnchor = 'left';
    }

    const fromAnchors = getShapeAnchors(fromEntry.obj);
    const toAnchors = getShapeAnchors(toEntry.obj);
    let p1 = fromAnchors.find((a) => a.type === fromAnchor) || fromAnchors[1];
    let p2 = toAnchors.find((a) => a.type === toAnchor) || toAnchors[3];

    let curvature = 0;
    if (isBackward) {
      const sign: 1 | -1 = topology.direction === 'TB' && fromAnchor !== 'right' ? -1 : topology.direction === 'TB' ? 1 : -1;
      curvature =
        findCollisionFreeCurvature(
          p1,
          p2,
          edge.from,
          edge.to,
          placedList,
          sign,
          [165, 230, 300, 380],
          false
        ) ?? sign * 240;
    } else if (isSameLayer) {
      const orderDiff = Math.abs(toEntry.orderIdx - fromEntry.orderIdx);
      if (orderDiff >= 2) {
        const sign: 1 | -1 = idx % 2 === 0 ? 1 : -1;
        curvature =
          findCollisionFreeCurvature(
            p1,
            p2,
            edge.from,
            edge.to,
            placedList,
            sign,
            [135, 195, 260, 330]
          ) ?? sign * 210;
      }
    } else if (layerJump >= 2) {
      const midPt = (p1.y + p2.y) / 2;
      const sign: 1 | -1 =
        topology.direction === 'TB'
          ? (p1.x + p2.x) / 2 <= centerX
            ? -1
            : 1
          : midPt <= centerY
            ? -1
            : 1;

      const directHit = findCollisionFreeCurvature(
        p1,
        p2,
        edge.from,
        edge.to,
        placedList,
        sign,
        [0, 95, 145, 195]
      );

      if (directHit !== null) {
        curvature = directHit;
      } else {
        const detourTries: Array<{ from: AnchorType; to: AnchorType; s: 1 | -1 }> =
          topology.direction === 'TB'
            ? p1.x <= centerX
              ? [
                  { from: 'left', to: 'top', s: -1 },
                  { from: 'left', to: 'left', s: -1 },
                  { from: 'right', to: 'top', s: 1 },
                ]
              : [
                  { from: 'right', to: 'top', s: 1 },
                  { from: 'right', to: 'right', s: 1 },
                  { from: 'left', to: 'top', s: -1 },
                ]
            : p1.y <= centerY
              ? [
                  { from: 'top', to: 'left', s: -1 },
                  { from: 'top', to: 'top', s: -1 },
                  { from: 'bottom', to: 'left', s: 1 },
                ]
              : [
                  { from: 'bottom', to: 'left', s: 1 },
                  { from: 'bottom', to: 'bottom', s: 1 },
                  { from: 'top', to: 'left', s: -1 },
                ];

        let resolved = false;
        for (const attempt of detourTries) {
          const ap1 = fromAnchors.find((a) => a.type === attempt.from) || p1;
          const ap2 = toAnchors.find((a) => a.type === attempt.to) || p2;
          const found = findCollisionFreeCurvature(
            ap1,
            ap2,
            edge.from,
            edge.to,
            placedList,
            attempt.s,
            [70, 120, 175, 240, 310],
            false
          );
          if (found !== null) {
            fromAnchor = attempt.from;
            toAnchor = attempt.to;
            p1 = ap1;
            p2 = ap2;
            curvature = found;
            resolved = true;
            break;
          }
        }
        if (!resolved) {
          curvature = sign * 260;
        }
      }
    }

    const connector = createSmartConnector({
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      fromId: (fromEntry.obj as any).id,
      toId: (toEntry.obj as any).id,
      fromAnchor,
      toAnchor,
      stroke: isBackward ? '#f59e0b' : '#818cf8',
      strokeWidth: 2,
      isCurved: curvature !== 0,
      curvature,
      arrowhead: 'end',
    });

    canvas.add(connector);
    connector.setCoords();
    createdObjects.push(connector);

    if (edge.label) {
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const ldx = p2.x - p1.x;
      const ldy = p2.y - p1.y;
      const len = Math.hypot(ldx, ldy) || 1;
      const normX = -ldy / len;
      const normY = ldx / len;
      const labelShift = curvature !== 0 ? curvature * 0.5 : -11;

      const edgeText = new IText(edge.label, {
        id: nanoid(8),
        left: curvature !== 0 ? mx + normX * labelShift : mx,
        top: curvature !== 0 ? my + normY * labelShift : my + labelShift,
        originX: 'center',
        originY: 'center',
        fontSize: 10.5,
        fontWeight: '600',
        fontFamily: 'Plus Jakarta Sans',
        fill: isDarkTheme ? '#e2e8f0' : '#1e293b',
        backgroundColor: isDarkTheme ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)',
        padding: 3,
        objectCaching: false,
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
