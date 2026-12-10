import { Canvas, Rect, Polygon, Textbox, Group, Shadow, type FabricObject } from 'fabric';
import { nanoid } from 'nanoid';
import { createSmartConnector, getShapeAnchors, type AnchorType } from './connectors';

export type TemplateId =
  | 'cloud-architecture'
  | 'microservices-cicd'
  | 'erd-database-schema'
  | 'decision-flowchart'
  | 'user-onboarding-flow'
  | 'kanban-board'
  | 'sprint-retrospective'
  | 'swot-analysis'
  | 'mind-map';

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
    id: 'microservices-cicd',
    title: 'CI/CD DevOps Pipeline',
    subtitle: 'Git Push → Build → Test Gate → Registry → Deploy',
    description:
      'Automated build, test verification diamond, failure alerting, and zero-downtime deployment flow.',
    category: 'System Design',
    accentColor: '#06b6d4',
    tags: ['Pipeline', 'Quality Gate', 'DevOps'],
  },
  {
    id: 'erd-database-schema',
    title: 'Database Schema (ERD)',
    subtitle: 'Users ↔ Workspaces ↔ BoardObjects ↔ ChatMessages',
    description:
      'Relational entity cards listing primary & foreign keys linked with cardinality connectors.',
    category: 'Data & Backend',
    accentColor: '#8b5cf6',
    tags: ['4 Tables', '1:N Relations', 'Schema'],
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
    id: 'user-onboarding-flow',
    title: 'User Onboarding Funnel',
    subtitle: 'Sign Up → Verify Email → Setup Board → Invite Team',
    description:
      'Product activation journey mapping verification retries and collaborative activation milestones.',
    category: 'Product & Logic',
    accentColor: '#ec4899',
    tags: ['SaaS Flow', 'Retry Path', 'UX Journey'],
  },
  {
    id: 'kanban-board',
    title: 'Kanban Sprint Board',
    subtitle: 'To Do • In Progress • Done Task Columns',
    description:
      'Agile task tracking board pre-populated with customizable sticky task cards across three stages.',
    category: 'Agile & Team',
    accentColor: '#3b82f6',
    tags: ['3 Columns', '6 Task Cards', 'Kanban'],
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
  {
    id: 'swot-analysis',
    title: 'SWOT Strategy Matrix',
    subtitle: 'Strengths • Weaknesses • Opportunities • Threats',
    description:
      '2×2 strategic planning quadrant board for product reviews, competitive audits, and team workshops.',
    category: 'Ideation & Strategy',
    accentColor: '#14b8a6',
    tags: ['2×2 Matrix', '8 Sticky Notes', 'Strategy'],
  },
  {
    id: 'mind-map',
    title: 'Product Mind Map',
    subtitle: 'Core Vision branching to Users, Features, Tech & Growth',
    description:
      'Radial brainstorming map with a central topic node and curved topic branches ready to expand.',
    category: 'Ideation & Strategy',
    accentColor: '#a855f7',
    tags: ['Radial Map', 'Curved Links', 'Brainstorm'],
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
  textAlign?: 'left' | 'center' | 'right';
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
  textAlign = 'center',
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
        selectable: false,
        evented: false,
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
      selectable: false,
      evented: false,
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
    textAlign,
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
    objectCaching: false,
  } as any);
}

/**
 * Creates a compact editable badge pill (for diagram headers, protocol labels, Yes/No tags)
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
    selectable: false,
    evented: false,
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
    objectCaching: false,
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
    selectable: false,
    evented: false,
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
    objectCaching: false,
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

interface BoardColumnSpec {
  title: string;
  zoneFill: string;
  zoneStroke: string;
  headerFill: string;
  notes: { text: string; fill: string }[];
}

/**
 * Shared 3-column board builder (used by Kanban Sprint Board & Agile Sprint Retrospective)
 */
function buildColumnBoard(
  cx: number,
  cy: number,
  bannerText: string,
  columnsSpec: BoardColumnSpec[]
): FabricObject[] {
  const objects: FabricObject[] = [];

  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 236,
      width: 280,
      height: 38,
      text: bannerText,
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 14,
      fontWeight: '700',
    })
  );

  const colW = 280;
  const colH = 396;
  const colStep = 308;
  const boardCenterY = cy + 12;

  const columns = columnsSpec.map((col, idx) => ({
    ...col,
    x: cx + (idx - 1) * colStep,
  }));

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

function buildCloudArchitecture(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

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
  const stepX = 222;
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
      edgeLabel: 'RPC',
      edgeColor: '#f59e0b',
    },
    {
      label: 'Microservices\n(Core Business)',
      fill: '#e9d5ff',
      stroke: '#8b5cf6',
      edgeLabel: 'Query',
      edgeColor: '#8b5cf6',
    },
    {
      label: 'Database\n(Primary + Cache)',
      fill: '#bbf7d0',
      stroke: '#10b981',
      edgeLabel: '',
      edgeColor: '#10b981',
    },
  ];

  const nodes = specs.map((s, idx) =>
    createLabeledNode({
      left: startX + idx * stepX,
      top: cy + 12,
      width: nodeW,
      height: nodeH,
      label: s.label,
      fill: s.fill,
      stroke: s.stroke,
      rx: 12,
      fontSize: 13,
      fontWeight: '600',
    })
  );

  objects.push(...nodes);

  for (let i = 0; i < nodes.length - 1; i++) {
    const conn = connectShapes(nodes[i], 'right', nodes[i + 1], 'left', specs[i].edgeColor);
    objects.push(conn);

    if (specs[i].edgeLabel) {
      const midX = startX + i * stepX + stepX / 2;
      objects.push(
        createBadgePill({
          left: midX,
          top: cy + 12 - 22,
          width: 54,
          height: 22,
          text: specs[i].edgeLabel,
          fill: '#ffffff',
          stroke: specs[i].edgeColor,
          textColor: '#0f172a',
          fontSize: 10,
          fontWeight: '700',
        })
      );
    }
  }

  return objects;
}

function buildMicroservicesCicd(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 190,
      width: 260,
      height: 36,
      text: '⚙️  CI/CD & DevOps Pipeline',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 13,
      fontWeight: '700',
    })
  );

  const gitNode = createLabeledNode({
    left: cx - 340,
    top: cy - 20,
    width: 150,
    height: 76,
    label: '1. Git Push\nPR / Main Branch',
    fill: '#e0e7ff',
    stroke: '#6366f1',
  });

  const buildNode = createLabeledNode({
    left: cx - 135,
    top: cy - 20,
    width: 150,
    height: 76,
    label: '2. Build & Lint\nCompile + Static',
    fill: '#bae6fd',
    stroke: '#0284c7',
  });

  const gateDiamond = createLabeledNode({
    left: cx + 75,
    top: cy - 20,
    width: 150,
    height: 112,
    shape: 'diamond',
    label: 'Tests\nPass?',
    fill: '#fed7aa',
    stroke: '#f59e0b',
  });

  const registryNode = createLabeledNode({
    left: cx + 285,
    top: cy - 88,
    width: 162,
    height: 72,
    label: '3. Docker Registry\nPush Image Tag',
    fill: '#e9d5ff',
    stroke: '#8b5cf6',
  });

  const deployNode = createLabeledNode({
    left: cx + 285,
    top: cy + 64,
    width: 162,
    height: 72,
    label: '4. Deploy Cluster\nZero Downtime',
    fill: '#bbf7d0',
    stroke: '#10b981',
  });

  const alertNode = createLabeledNode({
    left: cx + 75,
    top: cy + 150,
    width: 170,
    height: 68,
    label: 'Rollback & Alert\nNotify #devops',
    fill: '#fbcfe8',
    stroke: '#ec4899',
  });

  objects.push(gitNode, buildNode, gateDiamond, registryNode, deployNode, alertNode);
  objects.push(
    connectShapes(gitNode, 'right', buildNode, 'left', '#6366f1'),
    connectShapes(buildNode, 'right', gateDiamond, 'left', '#0284c7'),
    connectShapes(gateDiamond, 'top', registryNode, 'left', '#10b981', -24),
    connectShapes(registryNode, 'bottom', deployNode, 'top', '#8b5cf6'),
    connectShapes(gateDiamond, 'bottom', alertNode, 'top', '#ec4899')
  );

  objects.push(
    createBadgePill({
      left: cx + 165,
      top: cy - 92,
      width: 52,
      height: 22,
      text: 'Pass',
      fill: '#bbf7d0',
      stroke: '#10b981',
      textColor: '#065f46',
      fontSize: 10,
    }),
    createBadgePill({
      left: cx + 114,
      top: cy + 72,
      width: 48,
      height: 22,
      text: 'Fail',
      fill: '#fbcfe8',
      stroke: '#ec4899',
      textColor: '#9d174d',
      fontSize: 10,
    })
  );

  return objects;
}

function buildErdDatabaseSchema(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 235,
      width: 260,
      height: 36,
      text: '🗄️  Database Schema (ERD)',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 13,
      fontWeight: '700',
    })
  );

  const usersTbl = createLabeledNode({
    left: cx - 260,
    top: cy - 85,
    width: 215,
    height: 130,
    label: 'USERS\n──────────────\nPK  userId : string\n     name : string\n     email : string',
    fill: '#e0e7ff',
    stroke: '#6366f1',
    fontSize: 12,
    textAlign: 'left',
  });

  const boardsTbl = createLabeledNode({
    left: cx + 30,
    top: cy - 85,
    width: 225,
    height: 130,
    label: 'BOARDS\n──────────────\nPK  boardId : string\nFK  ownerId : string\n     title : string',
    fill: '#bae6fd',
    stroke: '#0284c7',
    fontSize: 12,
    textAlign: 'left',
  });

  const objectsTbl = createLabeledNode({
    left: cx - 120,
    top: cy + 125,
    width: 225,
    height: 130,
    label: 'BOARD_OBJECTS\n──────────────\nPK  objectId : string\nFK  boardId : string\n     data : json',
    fill: '#e9d5ff',
    stroke: '#8b5cf6',
    fontSize: 12,
    textAlign: 'left',
  });

  const messagesTbl = createLabeledNode({
    left: cx + 220,
    top: cy + 125,
    width: 225,
    height: 130,
    label: 'CHAT_MESSAGES\n──────────────\nPK  messageId : string\nFK  boardId : string\n     text : string',
    fill: '#bbf7d0',
    stroke: '#10b981',
    fontSize: 12,
    textAlign: 'left',
  });

  objects.push(usersTbl, boardsTbl, objectsTbl, messagesTbl);
  objects.push(
    connectShapes(usersTbl, 'right', boardsTbl, 'left', '#6366f1'),
    connectShapes(boardsTbl, 'bottom', objectsTbl, 'top', '#8b5cf6', 25),
    connectShapes(boardsTbl, 'bottom', messagesTbl, 'top', '#10b981', -25)
  );

  objects.push(
    createBadgePill({
      left: cx - 115,
      top: cy - 108,
      width: 48,
      height: 22,
      text: '1 : N',
      fill: '#ffffff',
      stroke: '#6366f1',
      textColor: '#4338ca',
      fontSize: 10,
    }),
    createBadgePill({
      left: cx - 64,
      top: cy + 20,
      width: 48,
      height: 22,
      text: '1 : N',
      fill: '#ffffff',
      stroke: '#8b5cf6',
      textColor: '#6d28d9',
      fontSize: 10,
    }),
    createBadgePill({
      left: cx + 148,
      top: cy + 20,
      width: 48,
      height: 22,
      text: '1 : N',
      fill: '#ffffff',
      stroke: '#10b981',
      textColor: '#047857',
      fontSize: 10,
    })
  );

  return objects;
}

function buildDecisionFlowchart(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 235,
      width: 240,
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
    top: cy - 155,
    width: 164,
    height: 58,
    label: 'Start\nUser Request',
    fill: '#bbf7d0',
    stroke: '#10b981',
    rx: 29,
    fontSize: 13,
  });

  const conditionDiamond = createLabeledNode({
    left: cx,
    top: cy - 20,
    width: 168,
    height: 118,
    shape: 'diamond',
    label: 'Is Authorized?',
    fill: '#fed7aa',
    stroke: '#f59e0b',
    fontSize: 13,
    fontWeight: '700',
  });

  const yesBranch = createLabeledNode({
    left: cx - 220,
    top: cy + 115,
    width: 176,
    height: 76,
    label: 'Grant Access\nLoad Dashboard',
    fill: '#bae6fd',
    stroke: '#0284c7',
    rx: 10,
    fontSize: 13,
  });

  const noBranch = createLabeledNode({
    left: cx + 220,
    top: cy + 115,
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

  objects.push(
    connectShapes(startNode, 'bottom', conditionDiamond, 'top', '#64748b'),
    connectShapes(conditionDiamond, 'left', yesBranch, 'top', '#10b981', 34),
    connectShapes(conditionDiamond, 'right', noBranch, 'top', '#ec4899', -34),
    connectShapes(yesBranch, 'bottom', endNode, 'left', '#10b981', 30),
    connectShapes(noBranch, 'bottom', endNode, 'right', '#ec4899', -30)
  );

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
    })
  );

  return objects;
}

function buildUserOnboardingFlow(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 175,
      width: 260,
      height: 36,
      text: '🚀  User Onboarding Funnel',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 13,
      fontWeight: '700',
    })
  );

  const signupNode = createLabeledNode({
    left: cx - 320,
    top: cy - 20,
    width: 158,
    height: 76,
    label: '1. Sign Up\nEmail or OAuth',
    fill: '#e0e7ff',
    stroke: '#6366f1',
  });

  const verifyDiamond = createLabeledNode({
    left: cx - 105,
    top: cy - 20,
    width: 158,
    height: 112,
    shape: 'diamond',
    label: 'Email\nVerified?',
    fill: '#fed7aa',
    stroke: '#f59e0b',
  });

  const setupNode = createLabeledNode({
    left: cx + 115,
    top: cy - 20,
    width: 160,
    height: 76,
    label: '2. Setup Board\nChoose Template',
    fill: '#bae6fd',
    stroke: '#0284c7',
  });

  const inviteNode = createLabeledNode({
    left: cx + 330,
    top: cy - 20,
    width: 158,
    height: 76,
    label: '3. Invite Team\nShare Live Link',
    fill: '#bbf7d0',
    stroke: '#10b981',
  });

  const resendNode = createLabeledNode({
    left: cx - 105,
    top: cy + 135,
    width: 170,
    height: 68,
    label: 'Resend Verification\nReminder Email',
    fill: '#fbcfe8',
    stroke: '#ec4899',
  });

  objects.push(signupNode, verifyDiamond, setupNode, inviteNode, resendNode);
  objects.push(
    connectShapes(signupNode, 'right', verifyDiamond, 'left', '#6366f1'),
    connectShapes(verifyDiamond, 'right', setupNode, 'left', '#10b981'),
    connectShapes(setupNode, 'right', inviteNode, 'left', '#0284c7'),
    connectShapes(verifyDiamond, 'bottom', resendNode, 'top', '#ec4899')
  );

  return objects;
}

function buildKanbanBoard(cx: number, cy: number): FabricObject[] {
  return buildColumnBoard(cx, cy, '📋  Kanban Sprint Board', [
    {
      title: '📌 To Do',
      zoneFill: 'rgba(59, 130, 246, 0.08)',
      zoneStroke: '#3b82f6',
      headerFill: '#bae6fd',
      notes: [
        { text: 'Design user profile permissions modal & RBAC states.', fill: '#bae6fd' },
        { text: 'Write API rate-limit tests for AI endpoint.', fill: '#fef08a' },
      ],
    },
    {
      title: '⚡ In Progress',
      zoneFill: 'rgba(245, 158, 11, 0.08)',
      zoneStroke: '#f59e0b',
      headerFill: '#fed7aa',
      notes: [
        { text: 'Integrate Presentation Mode slide transitions & live sync.', fill: '#fed7aa' },
        { text: 'Optimize large board export JSON performance.', fill: '#e9d5ff' },
      ],
    },
    {
      title: '✅ Done',
      zoneFill: 'rgba(16, 185, 129, 0.08)',
      zoneStroke: '#10b981',
      headerFill: '#bbf7d0',
      notes: [
        { text: 'Shipped live project chat with edit, delete & images.', fill: '#bbf7d0' },
        { text: 'Updated CollabSpace header branding & Light default theme.', fill: '#fbcfe8' },
      ],
    },
  ]);
}

function buildSprintRetrospective(cx: number, cy: number): FabricObject[] {
  return buildColumnBoard(cx, cy, '🎯  Agile Sprint Retrospective', [
    {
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
      title: '🚀 Action Items',
      zoneFill: 'rgba(99, 102, 241, 0.08)',
      zoneStroke: '#6366f1',
      headerFill: '#bae6fd',
      notes: [
        { text: 'Lock API contracts & designs 24h before sprint planning.', fill: '#bae6fd' },
        { text: '@Team to parallelize E2E CI pipeline by next Wednesday.', fill: '#e9d5ff' },
      ],
    },
  ]);
}

function buildSwotAnalysis(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  objects.push(
    createBadgePill({
      left: cx,
      top: cy - 265,
      width: 260,
      height: 36,
      text: '🧭  SWOT Strategy Matrix',
      fill: '#f8fafc',
      stroke: '#cbd5e1',
      textColor: '#0f172a',
      fontSize: 13,
      fontWeight: '700',
    })
  );

  const qW = 390;
  const qH = 225;
  const offsetX = qW / 2 + 12;
  const offsetY = qH / 2 + 12;

  const quadrants = [
    {
      x: cx - offsetX,
      y: cy - offsetY + 12,
      title: '💪 Strengths',
      zoneFill: 'rgba(16, 185, 129, 0.08)',
      zoneStroke: '#10b981',
      headerFill: '#bbf7d0',
      notes: [
        { text: 'Real-time canvas + AI diagramming in one workspace.', fill: '#bbf7d0' },
        { text: 'Zero-login guest onboarding for quick team demos.', fill: '#fef08a' },
      ],
    },
    {
      x: cx + offsetX,
      y: cy - offsetY + 12,
      title: '⚡ Weaknesses',
      zoneFill: 'rgba(245, 158, 11, 0.08)',
      zoneStroke: '#f59e0b',
      headerFill: '#fed7aa',
      notes: [
        { text: 'Mobile touch gestures need further refinement.', fill: '#fed7aa' },
        { text: 'Offline local-first conflict sync not yet enabled.', fill: '#fbcfe8' },
      ],
    },
    {
      x: cx - offsetX,
      y: cy + offsetY + 12,
      title: '🌱 Opportunities',
      zoneFill: 'rgba(59, 130, 246, 0.08)',
      zoneStroke: '#3b82f6',
      headerFill: '#bae6fd',
      notes: [
        { text: 'Remote engineering & architecture review workshops.', fill: '#bae6fd' },
        { text: 'Exportable documentation & live slide decks.', fill: '#e0e7ff' },
      ],
    },
    {
      x: cx + offsetX,
      y: cy + offsetY + 12,
      title: '🛡️ Threats',
      zoneFill: 'rgba(239, 68, 68, 0.08)',
      zoneStroke: '#ef4444',
      headerFill: '#fbcfe8',
      notes: [
        { text: 'Crowded market with incumbent whiteboard suites.', fill: '#fbcfe8' },
        { text: 'Third-party AI API latency spikes during demos.', fill: '#e9d5ff' },
      ],
    },
  ];

  quadrants.forEach((q) => {
    objects.push(
      new Rect({
        id: nanoid(8),
        left: q.x,
        top: q.y,
        originX: 'center',
        originY: 'center',
        width: qW,
        height: qH,
        rx: 12,
        ry: 12,
        fill: q.zoneFill,
        stroke: q.zoneStroke,
        strokeWidth: 2,
        strokeDashArray: [6, 4],
      } as any)
    );
  });

  quadrants.forEach((q) => {
    objects.push(
      createBadgePill({
        left: q.x,
        top: q.y - qH / 2 + 26,
        width: 180,
        height: 30,
        text: q.title,
        fill: q.headerFill,
        stroke: q.zoneStroke,
        textColor: '#0f172a',
        fontSize: 12,
        fontWeight: '700',
      })
    );

    q.notes.forEach((note, idx) => {
      objects.push(
        createStickyCard({
          left: q.x + (idx === 0 ? -90 : 90),
          top: q.y + 22,
          width: 166,
          height: 124,
          text: note.text,
          fill: note.fill,
        })
      );
    });
  });

  return objects;
}

function buildMindMap(cx: number, cy: number): FabricObject[] {
  const objects: FabricObject[] = [];

  const hub = createLabeledNode({
    left: cx,
    top: cy,
    width: 196,
    height: 82,
    label: 'Core Product\nVision 2026',
    fill: '#e0e7ff',
    stroke: '#6366f1',
    rx: 41,
    fontSize: 15,
    fontWeight: '700',
  });

  const branches = [
    {
      x: cx - 280,
      y: cy - 135,
      anchorFrom: 'left' as AnchorType,
      anchorTo: 'right' as AnchorType,
      title: 'Target Users\nTeams & Architects',
      fill: '#bae6fd',
      stroke: '#0284c7',
      curve: 24,
      leaf: { x: cx - 470, y: cy - 135, label: 'SaaS Builders\nDesign Leads' },
    },
    {
      x: cx + 280,
      y: cy - 135,
      anchorFrom: 'right' as AnchorType,
      anchorTo: 'left' as AnchorType,
      title: 'Key Features\nAI + Live Slides',
      fill: '#bbf7d0',
      stroke: '#10b981',
      curve: -24,
      leaf: { x: cx + 470, y: cy - 135, label: 'Real-Time Sync\nLive Chat' },
    },
    {
      x: cx - 280,
      y: cy + 135,
      anchorFrom: 'left' as AnchorType,
      anchorTo: 'right' as AnchorType,
      title: 'Tech Stack\nReact + Fabric + IO',
      fill: '#fed7aa',
      stroke: '#f59e0b',
      curve: -24,
      leaf: { x: cx - 470, y: cy + 135, label: 'MongoDB\nGemini AI' },
    },
    {
      x: cx + 280,
      y: cy + 135,
      anchorFrom: 'right' as AnchorType,
      anchorTo: 'left' as AnchorType,
      title: 'Growth Plan\nTemplates & Share',
      fill: '#fbcfe8',
      stroke: '#ec4899',
      curve: 24,
      leaf: { x: cx + 470, y: cy + 135, label: 'Public Links\nCommunity' },
    },
  ];

  objects.push(hub);

  branches.forEach((b) => {
    const branchNode = createLabeledNode({
      left: b.x,
      top: b.y,
      width: 170,
      height: 70,
      label: b.title,
      fill: b.fill,
      stroke: b.stroke,
      rx: 14,
      fontSize: 13,
    });

    const leafNode = createLabeledNode({
      left: b.leaf.x,
      top: b.leaf.y,
      width: 144,
      height: 58,
      label: b.leaf.label,
      fill: '#ffffff',
      stroke: b.stroke,
      rx: 29,
      fontSize: 12,
    });

    objects.push(
      branchNode,
      leafNode,
      connectShapes(hub, b.anchorFrom, branchNode, b.anchorTo, b.stroke, b.curve),
      connectShapes(branchNode, b.anchorFrom, leafNode, b.anchorTo, b.stroke)
    );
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
    case 'microservices-cicd':
      objects = buildMicroservicesCicd(centerX, centerY);
      break;
    case 'erd-database-schema':
      objects = buildErdDatabaseSchema(centerX, centerY);
      break;
    case 'decision-flowchart':
      objects = buildDecisionFlowchart(centerX, centerY);
      break;
    case 'user-onboarding-flow':
      objects = buildUserOnboardingFlow(centerX, centerY);
      break;
    case 'kanban-board':
      objects = buildKanbanBoard(centerX, centerY);
      break;
    case 'sprint-retrospective':
      objects = buildSprintRetrospective(centerX, centerY);
      break;
    case 'swot-analysis':
      objects = buildSwotAnalysis(centerX, centerY);
      break;
    case 'mind-map':
      objects = buildMindMap(centerX, centerY);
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
