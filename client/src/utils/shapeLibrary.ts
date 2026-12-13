import {
  Rect,
  Circle,
  Ellipse,
  Triangle,
  Polygon,
  Path,
  Group,
  type FabricObject,
} from 'fabric';
import { nanoid } from 'nanoid';
import { createSmartConnector } from './connectors';
import {
  TECH_ICONS,
  TECH_ICON_BY_ID,
  createTechArchitectureCard,
  type TechShapeId,
  type TechCategory,
} from './techIcons';

export type ArrowShapeId =
  | 'arrow-right'
  | 'arrow-left'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-both'
  | 'arrow-curved'
  | 'arrow-dashed'
  | 'arrow-double-dashed'
  | 'block-arrow-left'
  | 'block-arrow-up'
  | 'block-arrow-down'
  | 'block-arrow-double'
  | 'chevron-arrow'
  | 'bent-arrow'
  | 'u-turn-arrow';

export type BaseDrawioShapeId =
  | 'user-actor'
  | 'user-profile'
  | 'user-team'
  | 'user-admin'
  | 'diamond'
  | 'process'
  | 'terminator'
  | 'parallelogram'
  | 'hexagon'
  | 'triangle'
  | 'document'
  | 'callout'
  | 'block-arrow'
  | 'star'
  | 'cloud'
  | 'database'
  | 'server'
  | 'queue'
  | 'browser'
  | 'mobile'
  | 'container';

export type DrawioShapeId = BaseDrawioShapeId | ArrowShapeId | TechShapeId;

export type ShapeCategory =
  | 'Users & People'
  | 'Flowchart & Logic'
  | 'Arrows & Connectors'
  | 'Cloud, System & UI'
  | TechCategory;

export interface DrawioShapeDef {
  id: DrawioShapeId;
  name: string;
  category: ShapeCategory;
  keywords: string[];
}

export const SHAPE_CATEGORIES: ShapeCategory[] = [
  'Users & People',
  'Flowchart & Logic',
  'Arrows & Connectors',
  'Cloud, System & UI',
  'Languages & Runtimes',
  'Frameworks & Libraries',
  'Databases & Messaging',
  'Cloud, DevOps & Tools',
  'AI & SaaS Services',
];

export const DRAWIO_SHAPES: DrawioShapeDef[] = [
  // Users & People
  {
    id: 'user-actor',
    name: 'Actor',
    category: 'Users & People',
    keywords: ['user', 'person', 'actor', 'stickman', 'uml', 'human'],
  },
  {
    id: 'user-profile',
    name: 'User',
    category: 'Users & People',
    keywords: ['user', 'avatar', 'profile', 'account', 'member'],
  },
  {
    id: 'user-team',
    name: 'Team',
    category: 'Users & People',
    keywords: ['team', 'users', 'group', 'people', 'org', 'crowd'],
  },
  {
    id: 'user-admin',
    name: 'Auth Shield',
    category: 'Users & People',
    keywords: ['auth', 'admin', 'security', 'shield', 'role', 'guard'],
  },

  // Flowchart & Logic
  {
    id: 'diamond',
    name: 'Decision',
    category: 'Flowchart & Logic',
    keywords: ['decision', 'diamond', 'if', 'condition', 'branch'],
  },
  {
    id: 'process',
    name: 'Process',
    category: 'Flowchart & Logic',
    keywords: ['process', 'box', 'step', 'rectangle', 'action'],
  },
  {
    id: 'terminator',
    name: 'Start / End',
    category: 'Flowchart & Logic',
    keywords: ['start', 'end', 'pill', 'terminator', 'stadium'],
  },
  {
    id: 'parallelogram',
    name: 'Data (I/O)',
    category: 'Flowchart & Logic',
    keywords: ['data', 'input', 'output', 'parallelogram', 'io'],
  },
  {
    id: 'hexagon',
    name: 'Prepare',
    category: 'Flowchart & Logic',
    keywords: ['hexagon', 'prepare', 'loop', 'microservice', 'node'],
  },
  {
    id: 'triangle',
    name: 'Triangle',
    category: 'Flowchart & Logic',
    keywords: ['triangle', 'alert', 'warning', 'merge', 'extract'],
  },
  {
    id: 'document',
    name: 'Document',
    category: 'Flowchart & Logic',
    keywords: ['document', 'file', 'page', 'report', 'spec'],
  },
  {
    id: 'callout',
    name: 'Callout',
    category: 'Flowchart & Logic',
    keywords: ['callout', 'speech', 'comment', 'note', 'bubble'],
  },
  {
    id: 'block-arrow',
    name: 'Block Arrow',
    category: 'Flowchart & Logic',
    keywords: ['arrow', 'next', 'flow', 'direction', 'chevron'],
  },
  {
    id: 'star',
    name: 'Star',
    category: 'Flowchart & Logic',
    keywords: ['star', 'favorite', 'highlight', 'priority', 'rating'],
  },

  // Arrows & Connectors
  {
    id: 'arrow-right',
    name: 'Right Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'right', 'connector', 'line', 'direction', 'next'],
  },
  {
    id: 'arrow-left',
    name: 'Left Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'left', 'connector', 'back', 'previous', 'direction'],
  },
  {
    id: 'arrow-up',
    name: 'Up Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'up', 'connector', 'top', 'upload', 'direction'],
  },
  {
    id: 'arrow-down',
    name: 'Down Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'down', 'connector', 'bottom', 'download', 'direction'],
  },
  {
    id: 'arrow-both',
    name: 'Two-Way',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'double', 'both', 'bidirectional', 'sync', 'two-way'],
  },
  {
    id: 'arrow-curved',
    name: 'Curved Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'curve', 'curved', 'arc', 'bend', 'connector'],
  },
  {
    id: 'arrow-dashed',
    name: 'Dashed Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'dashed', 'dotted', 'async', 'optional', 'dependency'],
  },
  {
    id: 'arrow-double-dashed',
    name: 'Dash Two-Way',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'dashed', 'both', 'bidirectional', 'async', 'sync'],
  },
  {
    id: 'block-arrow-left',
    name: 'Block Left',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'block', 'left', 'wide', 'back', 'direction'],
  },
  {
    id: 'block-arrow-up',
    name: 'Block Up',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'block', 'up', 'wide', 'north', 'direction'],
  },
  {
    id: 'block-arrow-down',
    name: 'Block Down',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'block', 'down', 'wide', 'south', 'direction'],
  },
  {
    id: 'block-arrow-double',
    name: 'Double Block',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'block', 'double', 'two-way', 'bidirectional'],
  },
  {
    id: 'chevron-arrow',
    name: 'Chevron',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'chevron', 'step', 'stage', 'pipeline', 'process'],
  },
  {
    id: 'bent-arrow',
    name: 'L-Turn Arrow',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'bent', 'corner', 'elbow', 'turn', '90'],
  },
  {
    id: 'u-turn-arrow',
    name: 'U-Turn Loop',
    category: 'Arrows & Connectors',
    keywords: ['arrow', 'uturn', 'loop', 'return', 'retry', 'cycle'],
  },

  // Cloud, System & UI
  {
    id: 'cloud',
    name: 'Cloud',
    category: 'Cloud, System & UI',
    keywords: ['cloud', 'aws', 'gcp', 'internet', 'network'],
  },
  {
    id: 'database',
    name: 'Database',
    category: 'Cloud, System & UI',
    keywords: ['database', 'db', 'sql', 'storage', 'cylinder', 'postgres'],
  },
  {
    id: 'server',
    name: 'Server',
    category: 'Cloud, System & UI',
    keywords: ['server', 'compute', 'rack', 'host', 'backend', 'api'],
  },
  {
    id: 'queue',
    name: 'Queue',
    category: 'Cloud, System & UI',
    keywords: ['queue', 'kafka', 'broker', 'message', 'pipe', 'stream'],
  },
  {
    id: 'browser',
    name: 'Browser UI',
    category: 'Cloud, System & UI',
    keywords: ['browser', 'web', 'window', 'frontend', 'wireframe'],
  },
  {
    id: 'mobile',
    name: 'Mobile',
    category: 'Cloud, System & UI',
    keywords: ['mobile', 'phone', 'app', 'ios', 'android', 'device'],
  },
  {
    id: 'container',
    name: 'Container',
    category: 'Cloud, System & UI',
    keywords: ['container', 'frame', 'zone', 'swimlane', 'vpc', 'boundary'],
  },
  ...TECH_ICONS.map((icon) => ({
    id: icon.id,
    name: icon.name,
    category: icon.category,
    keywords: icon.keywords,
  })),
];

interface BuildShapeOptions {
  x: number;
  y: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

interface ConnectorPreset {
  dx1: number;
  dy1: number;
  dx2: number;
  dy2: number;
  isCurved?: boolean;
  curvature?: number;
  arrowhead: 'end' | 'both' | 'none';
  strokeDashArray?: number[];
}

const CONNECTOR_ARROW_PRESETS: Partial<Record<ArrowShapeId, ConnectorPreset>> = {
  'arrow-right': { dx1: -75, dy1: 0, dx2: 75, dy2: 0, arrowhead: 'end' },
  'arrow-left': { dx1: 75, dy1: 0, dx2: -75, dy2: 0, arrowhead: 'end' },
  'arrow-up': { dx1: 0, dy1: 75, dx2: 0, dy2: -75, arrowhead: 'end' },
  'arrow-down': { dx1: 0, dy1: -75, dx2: 0, dy2: 75, arrowhead: 'end' },
  'arrow-both': { dx1: -80, dy1: 0, dx2: 80, dy2: 0, arrowhead: 'both' },
  'arrow-curved': { dx1: -75, dy1: 18, dx2: 75, dy2: 18, isCurved: true, curvature: -52, arrowhead: 'end' },
  'arrow-dashed': { dx1: -75, dy1: 0, dx2: 75, dy2: 0, arrowhead: 'end', strokeDashArray: [8, 6] },
  'arrow-double-dashed': { dx1: -80, dy1: 0, dx2: 80, dy2: 0, arrowhead: 'both', strokeDashArray: [8, 6] },
};

const BLOCK_ARROW_POLYGONS: Partial<Record<ArrowShapeId, { x: number; y: number }[]>> = {
  'block-arrow-left': [
    { x: 0, y: 44 },
    { x: 56, y: 0 },
    { x: 56, y: 24 },
    { x: 146, y: 24 },
    { x: 146, y: 64 },
    { x: 56, y: 64 },
    { x: 56, y: 88 },
  ],
  'block-arrow-up': [
    { x: 44, y: 0 },
    { x: 88, y: 56 },
    { x: 64, y: 56 },
    { x: 64, y: 146 },
    { x: 24, y: 146 },
    { x: 24, y: 56 },
    { x: 0, y: 56 },
  ],
  'block-arrow-down': [
    { x: 24, y: 0 },
    { x: 64, y: 0 },
    { x: 64, y: 90 },
    { x: 88, y: 90 },
    { x: 44, y: 146 },
    { x: 0, y: 90 },
    { x: 24, y: 90 },
  ],
  'block-arrow-double': [
    { x: 0, y: 40 },
    { x: 44, y: 0 },
    { x: 44, y: 22 },
    { x: 116, y: 22 },
    { x: 116, y: 0 },
    { x: 160, y: 40 },
    { x: 116, y: 80 },
    { x: 116, y: 58 },
    { x: 44, y: 58 },
    { x: 44, y: 80 },
  ],
  'chevron-arrow': [
    { x: 0, y: 0 },
    { x: 105, y: 0 },
    { x: 140, y: 42 },
    { x: 105, y: 84 },
    { x: 0, y: 84 },
    { x: 35, y: 42 },
  ],
  'bent-arrow': [
    { x: 0, y: 120 },
    { x: 0, y: 24 },
    { x: 76, y: 24 },
    { x: 76, y: 0 },
    { x: 120, y: 42 },
    { x: 76, y: 84 },
    { x: 76, y: 60 },
    { x: 36, y: 60 },
    { x: 36, y: 120 },
  ],
};

/**
 * Generates any Draw.io library shape or Tech Architecture Card centered cleanly at (x, y)
 */
export function createDrawioShape(
  shapeId: DrawioShapeId,
  options: BuildShapeOptions
): FabricObject {
  const techSpec = (TECH_ICON_BY_ID as Record<string, typeof TECH_ICONS[number] | undefined>)[shapeId];
  if (techSpec) {
    return createTechArchitectureCard(techSpec, options);
  }

  const { x, y, fill = 'transparent', stroke = '#6366f1', strokeWidth = 2 } = options;
  const defaultFill = fill === 'transparent' ? '#ffffff' : fill;

  const connectorSpec = CONNECTOR_ARROW_PRESETS[shapeId as ArrowShapeId];
  if (connectorSpec) {
    const connector = createSmartConnector({
      x1: x + connectorSpec.dx1,
      y1: y + connectorSpec.dy1,
      x2: x + connectorSpec.dx2,
      y2: y + connectorSpec.dy2,
      stroke,
      strokeWidth,
      isCurved: connectorSpec.isCurved,
      curvature: connectorSpec.curvature,
      arrowhead: connectorSpec.arrowhead,
      strokeDashArray: connectorSpec.strokeDashArray,
    });
    connector.setCoords();
    return connector;
  }

  const blockPolyPts = BLOCK_ARROW_POLYGONS[shapeId as ArrowShapeId];
  if (blockPolyPts) {
    const poly = new Polygon(blockPolyPts, {
      id: nanoid(8),
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      fill: defaultFill,
      stroke,
      strokeWidth,
      strokeUniform: true,
    } as any);
    poly.setCoords();
    return poly;
  }

  if (shapeId === 'u-turn-arrow') {
    const uturn = new Path(
      'M 0 100 L 0 52 A 52 52 0 0 1 104 52 L 104 68 L 122 68 L 90 104 L 58 68 L 76 68 L 76 52 A 24 24 0 0 0 28 52 L 28 100 Z',
      {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: true,
      } as any
    );
    uturn.setCoords();
    return uturn;
  }

  let obj: FabricObject;

  switch (shapeId as BaseDrawioShapeId) {
    case 'user-actor': {
      const head = new Circle({
        id: nanoid(8),
        left: 0,
        top: -34,
        originX: 'center',
        originY: 'center',
        radius: 15,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      const stickLimbs = new Path(
        'M 0 -19 L 0 18 M -24 -4 L 24 -4 M 0 18 L -20 50 M 0 18 L 20 50',
        {
          id: nanoid(8),
          left: 0,
          top: 15,
          originX: 'center',
          originY: 'center',
          fill: 'transparent',
          preserveFill: true,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineCap: 'round',
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any
      );

      obj = new Group([head, stickLimbs], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'user-profile': {
      const head = new Circle({
        id: nanoid(8),
        left: 0,
        top: -22,
        originX: 'center',
        originY: 'center',
        radius: 18,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      const torso = new Path('M -36 40 C -36 8, 36 8, 36 40 Z', {
        id: nanoid(8),
        left: 0,
        top: 22,
        originX: 'center',
        originY: 'center',
        fill: defaultFill,
        isDiagramPath: true,
        stroke,
        strokeWidth,
        strokeLineJoin: 'round',
        strokeUniform: true,
      } as any);

      obj = new Group([head, torso], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'user-team': {
      const makePerson = (offsetX: number, offsetY: number, scale: number) => [
        new Circle({
          id: nanoid(8),
          left: offsetX,
          top: offsetY - 22 * scale,
          originX: 'center',
          originY: 'center',
          radius: 14 * scale,
          fill: defaultFill,
          stroke,
          strokeWidth,
          strokeUniform: true,
        } as any),
        new Path('M -28 28 C -28 2, 28 2, 28 28 Z', {
          id: nanoid(8),
          left: offsetX,
          top: offsetY + 12 * scale,
          originX: 'center',
          originY: 'center',
          scaleX: scale,
          scaleY: scale,
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any),
      ];

      obj = new Group(
        [
          ...makePerson(-28, -4, 0.8),
          ...makePerson(28, -4, 0.8),
          ...makePerson(0, 6, 1),
        ],
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          isCompoundShape: true,
          subTargetCheck: true,
        } as any
      );
      break;
    }

    case 'user-admin': {
      obj = new Path(
        'M 0 -54 L 46 -34 L 46 6 C 46 34, 20 48, 0 54 C -20 48, -46 34, -46 6 L -46 -34 Z',
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'diamond': {
      const w = 136;
      const h = 112;
      obj = new Polygon(
        [
          { x: w / 2, y: 0 },
          { x: w, y: h / 2 },
          { x: w / 2, y: h },
          { x: 0, y: h / 2 },
        ],
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          stroke,
          strokeWidth,
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'process': {
      obj = new Rect({
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        width: 164,
        height: 92,
        rx: 12,
        ry: 12,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);
      break;
    }

    case 'terminator': {
      obj = new Rect({
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        width: 164,
        height: 64,
        rx: 32,
        ry: 32,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);
      break;
    }

    case 'parallelogram': {
      const w = 164;
      const h = 88;
      const slant = 28;
      obj = new Polygon(
        [
          { x: slant, y: 0 },
          { x: w, y: 0 },
          { x: w - slant, y: h },
          { x: 0, y: h },
        ],
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          stroke,
          strokeWidth,
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'hexagon': {
      const w = 156;
      const h = 96;
      const inset = 30;
      obj = new Polygon(
        [
          { x: inset, y: 0 },
          { x: w - inset, y: 0 },
          { x: w, y: h / 2 },
          { x: w - inset, y: h },
          { x: inset, y: h },
          { x: 0, y: h / 2 },
        ],
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          stroke,
          strokeWidth,
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'triangle': {
      obj = new Triangle({
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        width: 120,
        height: 104,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);
      break;
    }

    case 'document': {
      obj = new Path(
        'M -68 -48 L 68 -48 L 68 32 Q 34 14 0 32 T -68 32 Z',
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'callout': {
      obj = new Path(
        'M -70 -48 L 70 -48 Q 80 -48 80 -38 L 80 18 Q 80 28 70 28 L 8 28 L -18 52 L -12 28 L -70 28 Q -80 28 -80 18 L -80 -38 Q -80 -48 -70 -48 Z',
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'block-arrow': {
      obj = new Polygon(
        [
          { x: 0, y: 24 },
          { x: 90, y: 24 },
          { x: 90, y: 0 },
          { x: 146, y: 44 },
          { x: 90, y: 88 },
          { x: 90, y: 64 },
          { x: 0, y: 64 },
        ],
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          stroke,
          strokeWidth,
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'star': {
      const pts: { x: number; y: number }[] = [];
      const outer = 58;
      const inner = 25;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        pts.push({
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r,
        });
      }
      obj = new Polygon(pts, {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);
      break;
    }

    case 'cloud': {
      obj = new Path(
        'M -48 36 C -78 36 -86 6 -60 -8 C -64 -38 -24 -52 2 -32 C 20 -56 64 -44 60 -12 C 86 -4 84 36 52 36 Z',
        {
          id: nanoid(8),
          left: x,
          top: y,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any
      );
      break;
    }

    case 'database': {
      const body = new Path(
        'M -52 -36 L -52 36 C -52 52, 52 52, 52 36 L 52 -36 Z',
        {
          id: nanoid(8),
          left: 0,
          top: 6,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeLineJoin: 'round',
          strokeUniform: true,
        } as any
      );

      const topCap = new Ellipse({
        id: nanoid(8),
        left: 0,
        top: -36,
        originX: 'center',
        originY: 'center',
        rx: 52,
        ry: 15,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      obj = new Group([body, topCap], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'server': {
      const card = new Rect({
        id: nanoid(8),
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        width: 112,
        height: 120,
        rx: 8,
        ry: 8,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      const dividers = new Path(
        'M -56 -20 L 56 -20 M -56 20 L 56 20',
        {
          id: nanoid(8),
          left: 0,
          top: 0,
          originX: 'center',
          originY: 'center',
          fill: 'transparent',
          preserveFill: true,
          isDiagramPath: true,
          stroke,
          strokeWidth: Math.max(1.5, strokeWidth * 0.8),
          strokeUniform: true,
        } as any
      );

      const leds = [-40, 0, 40].map(
        (slotY) =>
          new Circle({
            id: nanoid(8),
            left: -36,
            top: slotY,
            originX: 'center',
            originY: 'center',
            radius: 4,
            fill: stroke,
            stroke: stroke,
            strokeWidth: 1,
            preserveFill: true,
          } as any)
      );

      obj = new Group([card, dividers, ...leds], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'queue': {
      const pipe = new Path(
        'M -56 -28 L 56 -28 C 72 -28, 72 28, 56 28 L -56 28 C -72 28, -72 -28, -56 -28 Z',
        {
          id: nanoid(8),
          left: 0,
          top: 0,
          originX: 'center',
          originY: 'center',
          fill: defaultFill,
          isDiagramPath: true,
          stroke,
          strokeWidth,
          strokeUniform: true,
        } as any
      );

      const openingRim = new Path('M 56 -28 C 40 -28, 40 28, 56 28', {
        id: nanoid(8),
        left: 50,
        top: 0,
        originX: 'center',
        originY: 'center',
        fill: 'transparent',
        preserveFill: true,
        isDiagramPath: true,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      obj = new Group([pipe, openingRim], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'browser': {
      const frame = new Rect({
        id: nanoid(8),
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        width: 190,
        height: 128,
        rx: 10,
        ry: 10,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      const bar = new Path('M -95 -40 L 95 -40', {
        id: nanoid(8),
        left: 0,
        top: -40,
        originX: 'center',
        originY: 'center',
        fill: 'transparent',
        preserveFill: true,
        isDiagramPath: true,
        stroke,
        strokeWidth: Math.max(1.5, strokeWidth * 0.8),
        strokeUniform: true,
      } as any);

      const dots = ['#ef4444', '#f59e0b', '#10b981'].map(
        (dotColor, idx) =>
          new Circle({
            id: nanoid(8),
            left: -78 + idx * 14,
            top: -52,
            originX: 'center',
            originY: 'center',
            radius: 4,
            fill: dotColor,
            stroke: dotColor,
            strokeWidth: 0,
            preserveFill: true,
          } as any)
      );

      obj = new Group([frame, bar, ...dots], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'mobile': {
      const shell = new Rect({
        id: nanoid(8),
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        width: 86,
        height: 152,
        rx: 16,
        ry: 16,
        fill: defaultFill,
        stroke,
        strokeWidth,
        strokeUniform: true,
      } as any);

      const details = new Path('M -16 -62 L 16 -62 M -14 62 L 14 62', {
        id: nanoid(8),
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        fill: 'transparent',
        preserveFill: true,
        isDiagramPath: true,
        stroke,
        strokeWidth: 2,
        strokeLineCap: 'round',
        strokeUniform: true,
      } as any);

      obj = new Group([shell, details], {
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        isCompoundShape: true,
        subTargetCheck: true,
      } as any);
      break;
    }

    case 'container': {
      obj = new Rect({
        id: nanoid(8),
        left: x,
        top: y,
        originX: 'center',
        originY: 'center',
        width: 260,
        height: 170,
        rx: 12,
        ry: 12,
        fill: fill === 'transparent' ? 'rgba(99, 102, 241, 0.06)' : fill,
        stroke,
        strokeWidth,
        strokeDashArray: [6, 4],
        strokeUniform: true,
      } as any);
      break;
    }
  }

  obj.setCoords();
  return obj;
}
