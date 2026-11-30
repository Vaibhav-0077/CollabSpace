import { Canvas, Rect, Polygon, Textbox, Group, Shadow, type FabricObject } from 'fabric';
import { nanoid } from 'nanoid';
import { createSmartConnector, getShapeAnchors, type AnchorType } from './connectors';

export type TemplateId =
  | 'cloud-architecture'
  | 'decision-flowchart'
  | 'sprint-retrospective';

export interface TemplateMetadata {
  id: TemplateId;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  accentColor: string;
  tags: string[];
}

export const TEMPLATE_LIST: TemplateMetadata[] = [
  {
    id: 'cloud-architecture',
    title: 'Cloud Architecture',
    subtitle: 'Client → API Gateway → Auth → Microservices → Database',
    description:
      'End-to-end modern backend topology with smart magnetic arrows and protocol badges.',
    category: 'System Design',
    accentColor: '#6366f1',
    tags: ['5 Services', 'Magnetic Arrows', 'Editable'],
  },
  {
    id: 'decision-flowchart',
    title: 'Decision Flowchart',
    subtitle: 'Start → Condition Diamond → Yes/No Branches → End',
    description:
      'Logical branching workflow featuring a diamond condition node and converging outcomes.',
    category: 'Product & Logic',
    accentColor: '#f59e0b',
    tags: ['Diamond Node', 'Yes / No Paths', 'Curved Flow'],
  },
  {
    id: 'sprint-retrospective',
    title: 'Agile Sprint Retrospective',
    subtitle: 'What Went Well, What Didn\'t Go Well, Action Items',
    description:
      'Team review board organized into 3 structured zones with ready-to-edit pastel sticky notes.',
    category: 'Agile & Team',
    accentColor: '#10b981',
    tags: ['3 Columns', '6 Sticky Notes', 'Retro'],
  },
];

interface LabeledNodeOptions {
  left: number;
  top: number;
  width: number;
  height: number;
  label: string;
  fill: string;
  stroke: string;
  shape?: 'rect' | 'diamond';
  rx?: number;
  fontSize?: number;
  fontWeight?: string;
}

/**
 * Creates a centered editable node (Shape + Textbox inside a Group with subTargetCheck)
 */
function createLabeledNode({
  left,
  top,
  width,
  height,
  label,
  fill,
  stroke,
  shape = 'rect',
  rx = 10,
  fontSize = 13,
  fontWeight = '600',
}: LabeledNodeOptions): Group {
  const shadow = new Shadow({
    color: 'rgba(15, 23, 42, 0.14)',
    blur: 14,
    offsetX: 0,
    offsetY: 5,
  });

  let shapeObj: Rect | Polygon;
  if (shape === 'diamond') {
    const hw = width / 2;
    const hh = height / 2;
    shapeObj = new Polygon(
      [
        { x: 0, y: -hh },
        { x: hw, y: 0 },
        { x: 0, y: hh },
        { x: -hw, y: 0 },
      ],
      {
        id: nanoid(8),
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        fill,
        stroke,
        strokeWidth: 2,
        strokeUniform: true,
        shadow,
      } as any
    );
  } else {
    shapeObj = new Rect({
      id: nanoid(8),
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
      width,
      height,
      rx,
      ry: rx,
      fill,
      stroke,
      strokeWidth: 2,
      strokeUniform: true,
      shadow,
    } as any);
  }

  const textbox = new Textbox(label, {
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: shape === 'diamond' ? width * 0.65 : width - 22,
    fontSize,
    fontWeight,
    fontFamily: 'Plus Jakarta Sans',
    fill: '#1e293b',
    textAlign: 'center',
    editable: true,
    cursorColor: '#6366f1',
  } as any);

  return new Group([shapeObj, textbox], {
    id: nanoid(8),
    left,
    top,
    originX: 'center',
    originY: 'center',
    subTargetCheck: true,
  } as any);
}

/**
 * Creates a compact badge pill (for diagram headers, protocol labels, Yes/No tags)
 */
function createBadgePill({
  left,
  top,
  width,
  height,
  text,
  fill,
  stroke,
  textColor = '#1e293b',
  fontSize = 11,
  fontWeight = '700',
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  text: string;
  fill: string;
  stroke: string;
  textColor?: string;
  fontSize?: number;
  fontWeight?: string;
}): Group {
  const bg = new Rect({
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width,
    height,
    rx: height / 2,
    ry: height / 2,
    fill,
    stroke,
    strokeWidth: 1.5,
  } as any);

  const label = new Textbox(text, {
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: width - 12,
    fontSize,
    fontWeight,
    fontFamily: 'Plus Jakarta Sans',
    fill: textColor,
    textAlign: 'center',
    editable: true,
    cursorColor: '#6366f1',
  } as any);

  return new Group([bg, label], {
    id: nanoid(8),
    left,
    top,
    originX: 'center',
    originY: 'center',
    subTargetCheck: true,
  } as any);
}

/**
 * Creates an editable sticky note centered at (left, top)
 */
function createStickyCard({
  left,
  top,
  width,
  height,
  text,
  fill,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  text: string;
  fill: string;
}): Group {
  const bg = new Rect({
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width,
    height,
    fill,
    rx: 8,
    ry: 8,
    shadow: new Shadow({
      color: 'rgba(15, 23, 42, 0.16)',
      blur: 14,
      offsetX: 0,
      offsetY: 6,
    }),
  } as any);

  const tb = new Textbox(text, {
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: width - 28,
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Plus Jakarta Sans',
    fill: '#1e293b',
    textAlign: 'left',
    editable: true,
    cursorColor: '#6366f1',
  } as any);

  return new Group([bg, tb], {
    id: nanoid(8),
    left,
    top,
    originX: 'center',
    originY: 'center',
    subTargetCheck: true,
    isSticky: true,
  } as any);
}

/**
 * Creates a magnetic smart connector bound to exact shape anchors
 */
function connectShapes(
  fromShape: FabricObject,
  fromAnchor: AnchorType,
  toShape: FabricObject,
  toAnchor: AnchorType,
  stroke = '#818cf8',
  curvature = 0
) {
  const fromAnchors = getShapeAnchors(fromShape);
  const toAnchors = getShapeAnchors(toShape);
  const startPt = fromAnchors.find((a) => a.type === fromAnchor) || fromAnchors[1];
  const endPt = toAnchors.find((a) => a.type === toAnchor) || toAnchors[3];

  return createSmartConnector({
    x1: startPt.x,
    y1: startPt.y,
    x2: endPt.x,
    y2: endPt.y,
    fromId: (fromShape as any).id,
    toId: (toShape as any).id,
    fromAnchor,
    toAnchor,
    stroke,
    strokeWidth: 2,
    isCurved: Math.abs(curvature) > 0,
    curvature,
    arrowhead: 'end',
  });
}

function buildCloudArchitecture(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  // Diagram Title Banner
  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 115,
      width: 240,
      height: 36,
      text: '☁️  Cloud Architecture Flow',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 13,
      fontWeight: '700',
    })
  );

  const nodeW = 160;
  const nodeH = 88;
  const stepX = 222; // 160 width + 62 gap
  const startX = cx - stepX * 2;

  const specs = [
    {
      label: 'Client App\n(Web & Mobile)',
      fill: '#e0e7ff',
      stroke: '#6366f1',
      edgeLabel: 'HTTPS',
      edgeColor: '#6366f1',
    },
    {
      label: 'API Gateway\n(Routing & TLS)',
      fill: '#bae6fd',
      stroke: '#0284c7',
      edgeLabel: 'JWT',
      edgeColor: '#0284c7',
    },
    {
      label: 'Auth Service\n(Identity & RBAC)',
      fill: '#fed7aa',
      stroke: '#f59e0b',
      edgeLabel: 'gRPC',
      edgeColor: '#d97706',
    },
    {
      label: 'Microservices\n(Core Business)',
      fill: '#e9d5ff',
      stroke: '#8b5cf6',
      edgeLabel: 'SQL',
      edgeColor: '#8b5cf6',
    },
    {
      label: 'Database\n(Postgres & Redis)',
      fill: '#bbf7d0',
      stroke: '#10b981',
    },
  ];

  const nodes = specs.map((spec, idx) =>
    createLabeledNode({
      left: startX + idx * stepX,
      top: cy,
      width: nodeW,
      height: nodeH,
      label: spec.label,
      fill: spec.fill,
      stroke: spec.stroke,
      rx: 12,
      fontSize: 13,
    })
  );

  objects.push(...nodes);

  // Connect adjacent nodes sequentially with smart magnetic arrows & protocol pills
  for (let i = 0; i < nodes.length - 1; i++) {
    const fromNode = nodes[i];
    const toNode = nodes[i + 1];
    const spec = specs[i];
    const conn = connectShapes(
      fromNode,
      'right',
      toNode,
      'left',
      spec.edgeColor || '#818cf8'
    );
    objects.push(conn);

    if (spec.edgeLabel) {
      const midX = (startX + i * stepX + startX + (i + 1) * stepX) / 2;
      objects.push(
        createBadgePill({
          left: midX,
          top: cy - 22,
          width: 52,
          height: 22,
          text: spec.edgeLabel,
          fill: '#ffffff',
          stroke: spec.edgeColor || '#818cf8',
          textColor: '#1e293b',
          fontSize: 10,
          fontWeight: '700',
        })
      );
    }
  }

  return objects;
}

function buildDecisionFlowchart(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  // Diagram Header
  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 255,
      width: 220,
      height: 36,
      text: '🔀  Decision Flowchart',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 13,
      fontWeight: '700',
    })
  );

  const startNode = createLabeledNode({
    left: cx,
    top: cy - 180,
    width: 176,
    height: 58,
    label: 'Start\nUser Request',
    fill: '#bbf7d0',
    stroke: '#10b981',
    rx: 29,
    fontSize: 13,
  });

  const conditionDiamond = createLabeledNode({
    left: cx,
    top: cy - 40,
    width: 184,
    height: 112,
    label: 'Condition\nIs Authenticated?',
    fill: '#fed7aa',
    stroke: '#f59e0b',
    shape: 'diamond',
    fontSize: 13,
  });

  const yesBranch = createLabeledNode({
    left: cx - 195,
    top: cy + 95,
    width: 176,
    height: 76,
    label: 'Approve Access\nLoad Dashboard',
    fill: '#dcfce7',
    stroke: '#10b981',
    rx: 10,
    fontSize: 13,
  });

  const noBranch = createLabeledNode({
    left: cx + 195,
    top: cy + 95,
    width: 176,
    height: 76,
    label: 'Deny Access\nRedirect to Login',
    fill: '#fbcfe8',
    stroke: '#ec4899',
    rx: 10,
    fontSize: 13,
  });

  const endNode = createLabeledNode({
    left: cx,
    top: cy + 225,
    width: 176,
    height: 58,
    label: 'End\nLog Audit Event',
    fill: '#e0e7ff',
    stroke: '#6366f1',
    rx: 29,
    fontSize: 13,
  });

  objects.push(startNode, conditionDiamond, yesBranch, noBranch, endNode);

  // Connectors
  const cStartToCond = connectShapes(startNode, 'bottom', conditionDiamond, 'top', '#64748b');
  const cCondToYes = connectShapes(conditionDiamond, 'left', yesBranch, 'top', '#10b981', 34);
  const cCondToNo = connectShapes(conditionDiamond, 'right', noBranch, 'top', '#ec4899', -34);
  const cYesToEnd = connectShapes(yesBranch, 'bottom', endNode, 'left', '#10b981', 30);
  const cNoToEnd = connectShapes(noBranch, 'bottom', endNode, 'right', '#ec4899', -30);

  objects.push(cStartToCond, cCondToYes, cCondToNo, cYesToEnd, cNoToEnd);

  // Branch Badges (Yes / No)
  objects.push(
    createBadgePill({
      left: cx - 160,
      top: cy - 12,
      width: 48,
      height: 24,
      text: 'Yes',
      fill: '#bbf7d0',
      stroke: '#10b981',
      textColor: '#065f46',
      fontSize: 11,
      fontWeight: '700',
    }),
    createBadgePill({
      left: cx + 160,
      top: cy - 12,
      width: 48,
      height: 24,
      text: 'No',
      fill: '#fbcfe8',
      stroke: '#ec4899',
      textColor: '#9d174d',
      fontSize: 11,
      fontWeight: '700',
    })
  );

  return objects;
}

function buildSprintRetrospective(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  // Board Header Banner
  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 236,
      width: 280,
      height: 38,
      text: '🎯  Agile Sprint Retrospective',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 14,
      fontWeight: '700',
    })
  );

  const colW = 280;
  const colH = 396;
  const colStep = 308; // 280 + 28 gap
  const boardCenterY = cy + 12;

  const columns = [
    {
      x: cx - colStep,
      title: '👍 What Went Well',
      zoneFill: 'rgba(16, 185, 129, 0.08)',
      zoneStroke: '#10b981',
      headerFill: '#bbf7d0',
      notes: [
        { text: 'Shipped core sprint goal cleanly ahead of release deadline!', fill: '#bbf7d0' },
        { text: 'Fast code reviews and strong cross-team pairing.', fill: '#fef08a' },
      ],
    },
    {
      x: cx,
      title: '⚠️ What Didn\'t Go Well',
      zoneFill: 'rgba(239, 68, 68, 0.08)',
      zoneStroke: '#ef4444',
      headerFill: '#fbcfe8',
      notes: [
        { text: 'Unclear API edge cases caused mid-sprint scope rework.', fill: '#fbcfe8' },
        { text: 'Flaky integration tests slowed down CI deployments.', fill: '#fed7aa' },
      ],
    },
    {
      x: cx + colStep,
      title: '🚀 Action Items',
      zoneFill: 'rgba(99, 102, 241, 0.08)',
      zoneStroke: '#6366f1',
      headerFill: '#bae6fd',
      notes: [
        { text: 'Lock API contracts & designs 24h before sprint planning.', fill: '#bae6fd' },
        { text: '@Team to parallelize E2E CI pipeline by next Wednesday.', fill: '#e9d5ff' },
      ],
    },
  ];

  // Add Column containers first (lowest z-index behind sticky notes)
  const colBackgrounds = columns.map(
    (col) =>
      new Rect({
        id: nanoid(8),
        left: col.x,
        top: boardCenterY,
        originX: 'center',
        originY: 'center',
        width: colW,
        height: colH,
        rx: 14,
        ry: 14,
        fill: col.zoneFill,
        stroke: col.zoneStroke,
        strokeWidth: 2,
        strokeDashArray: [6, 4],
      } as any)
  );
  objects.push(...colBackgrounds);

  // Add Column headers & editable sticky notes on top
  columns.forEach((col) => {
    const headerTop = boardCenterY - colH / 2 + 30;
    objects.push(
      createBadgePill({
        left: col.x,
        top: headerTop,
        width: colW - 36,
        height: 36,
        text: col.title,
        fill: col.headerFill,
        stroke: col.zoneStroke,
        textColor: '#0f172a',
        fontSize: 13,
        fontWeight: '700',
      })
    );

    col.notes.forEach((note, idx) => {
      const noteY = headerTop + 102 + idx * 150;
      objects.push(
        createStickyCard({
          left: col.x,
          top: noteY,
          width: colW - 44,
          height: 132,
          text: note.text,
          fill: note.fill,
        })
      );
    });
  });

  return objects;
}

/**
 * Injects a pre-built template centered in the current viewport
 */
export function injectTemplate(canvas: Canvas, templateId: TemplateId): FabricObject[] {
  const zoom = canvas.getZoom() || 1;
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
  const centerX = (-vpt[4] + canvas.getWidth() / 2) / zoom;
  const centerY = (-vpt[5] + canvas.getHeight() / 2) / zoom;

  let objects: FabricObject[] = [];
  switch (templateId) {
    case 'cloud-architecture':
      objects = buildCloudArchitecture(centerX, centerY);
      break;
    case 'decision-flowchart':
      objects = buildDecisionFlowchart(centerX, centerY);
      break;
    case 'sprint-retrospective':
      objects = buildSprintRetrospective(centerX, centerY);
      break;
  }

  objects.forEach((obj) => {
    canvas.add(obj);
    obj.setCoords();
  });

  canvas.discardActiveObject();
  canvas.requestRenderAll();
  return objects;
}
