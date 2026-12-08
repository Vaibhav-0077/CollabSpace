import { Rect, Path as FabricPath, Textbox, Group, type FabricObject } from 'fabric';
import { nanoid } from 'nanoid';
import {
  siNodedotjs,
  siPython,
  siJavascript,
  siTypescript,
  siOpenjdk,
  siGo,
  siRust,
  siCplusplus,
  siReact,
  siNextdotjs,
  siVuedotjs,
  siAngular,
  siExpress,
  siTailwindcss,
  siVite,
  siFastapi,
  siDjango,
  siSpringboot,
  siGraphql,
  siSocketdotio,
  siPrisma,
  siZod,
  siPytorch,
  siTensorflow,
  siPandas,
  siScikitlearn,
  siJest,
  siMongodb,
  siPostgresql,
  siMysql,
  siRedis,
  siSqlite,
  siFirebase,
  siSupabase,
  siElasticsearch,
  siApachekafka,
  siRabbitmq,
  siDocker,
  siKubernetes,
  siGooglecloud,
  siCloudflare,
  siVercel,
  siGit,
  siGithub,
  siLinux,
  siNginx,
  siPostman,
  siNpm,
} from 'simple-icons';

export type TechCategory =
  | 'Languages & Runtimes'
  | 'Frameworks & Libraries'
  | 'Databases & Messaging'
  | 'Cloud, DevOps & Tools';

export type TechShapeId =
  | 'tech-nodejs'
  | 'tech-python'
  | 'tech-javascript'
  | 'tech-typescript'
  | 'tech-java'
  | 'tech-go'
  | 'tech-rust'
  | 'tech-cpp'
  | 'tech-react'
  | 'tech-nextjs'
  | 'tech-vue'
  | 'tech-angular'
  | 'tech-express'
  | 'tech-tailwind'
  | 'tech-vite'
  | 'tech-fastapi'
  | 'tech-django'
  | 'tech-springboot'
  | 'tech-graphql'
  | 'tech-socketio'
  | 'tech-prisma'
  | 'tech-zod'
  | 'tech-pytorch'
  | 'tech-tensorflow'
  | 'tech-pandas'
  | 'tech-sklearn'
  | 'tech-jest'
  | 'tech-mongodb'
  | 'tech-postgresql'
  | 'tech-mysql'
  | 'tech-redis'
  | 'tech-sqlite'
  | 'tech-firebase'
  | 'tech-supabase'
  | 'tech-elastic'
  | 'tech-kafka'
  | 'tech-rabbitmq'
  | 'tech-docker'
  | 'tech-kubernetes'
  | 'tech-gcp'
  | 'tech-cloudflare'
  | 'tech-vercel'
  | 'tech-git'
  | 'tech-github'
  | 'tech-linux'
  | 'tech-nginx'
  | 'tech-postman'
  | 'tech-npm';

export interface TechIconEntry {
  id: TechShapeId;
  name: string;
  category: TechCategory;
  path: string;
  hex: string;
  darkMono?: boolean;
  badgeBg?: string;
  keywords: string[];
}

export const TECH_ICONS: TechIconEntry[] = [
  // Languages & Runtimes
  {
    id: 'tech-nodejs',
    name: 'Node.js',
    category: 'Languages & Runtimes',
    path: siNodedotjs.path,
    hex: siNodedotjs.hex,
    keywords: ['node', 'nodejs', 'javascript', 'runtime', 'backend', 'server'],
  },
  {
    id: 'tech-python',
    name: 'Python',
    category: 'Languages & Runtimes',
    path: siPython.path,
    hex: siPython.hex,
    keywords: ['python', 'py', 'ai', 'ml', 'data', 'backend', 'script'],
  },
  {
    id: 'tech-javascript',
    name: 'JavaScript',
    category: 'Languages & Runtimes',
    path: siJavascript.path,
    hex: siJavascript.hex,
    badgeBg: '#0f172a',
    keywords: ['javascript', 'js', 'es6', 'web', 'frontend'],
  },
  {
    id: 'tech-typescript',
    name: 'TypeScript',
    category: 'Languages & Runtimes',
    path: siTypescript.path,
    hex: siTypescript.hex,
    keywords: ['typescript', 'ts', 'typed', 'javascript', 'frontend', 'backend'],
  },
  {
    id: 'tech-java',
    name: 'Java',
    category: 'Languages & Runtimes',
    path: siOpenjdk.path,
    hex: siOpenjdk.hex,
    darkMono: true,
    keywords: ['java', 'jdk', 'openjdk', 'jvm', 'backend'],
  },
  {
    id: 'tech-go',
    name: 'Go',
    category: 'Languages & Runtimes',
    path: siGo.path,
    hex: siGo.hex,
    keywords: ['go', 'golang', 'microservice', 'backend'],
  },
  {
    id: 'tech-rust',
    name: 'Rust',
    category: 'Languages & Runtimes',
    path: siRust.path,
    hex: siRust.hex,
    darkMono: true,
    keywords: ['rust', 'systems', 'wasm', 'cargo'],
  },
  {
    id: 'tech-cpp',
    name: 'C++',
    category: 'Languages & Runtimes',
    path: siCplusplus.path,
    hex: siCplusplus.hex,
    keywords: ['cpp', 'c++', 'systems', 'compiled'],
  },

  // Frameworks & Libraries
  {
    id: 'tech-react',
    name: 'React',
    category: 'Frameworks & Libraries',
    path: siReact.path,
    hex: siReact.hex,
    badgeBg: '#0f172a',
    keywords: ['react', 'reactjs', 'ui', 'frontend', 'library', 'jsx'],
  },
  {
    id: 'tech-nextjs',
    name: 'Next.js',
    category: 'Frameworks & Libraries',
    path: siNextdotjs.path,
    hex: siNextdotjs.hex,
    darkMono: true,
    keywords: ['nextjs', 'next', 'react', 'ssr', 'fullstack'],
  },
  {
    id: 'tech-vue',
    name: 'Vue.js',
    category: 'Frameworks & Libraries',
    path: siVuedotjs.path,
    hex: siVuedotjs.hex,
    keywords: ['vue', 'vuejs', 'frontend', 'spa'],
  },
  {
    id: 'tech-angular',
    name: 'Angular',
    category: 'Frameworks & Libraries',
    path: siAngular.path,
    hex: siAngular.hex,
    darkMono: true,
    keywords: ['angular', 'frontend', 'framework', 'google'],
  },
  {
    id: 'tech-express',
    name: 'Express',
    category: 'Frameworks & Libraries',
    path: siExpress.path,
    hex: siExpress.hex,
    darkMono: true,
    keywords: ['express', 'expressjs', 'node', 'api', 'rest', 'backend'],
  },
  {
    id: 'tech-tailwind',
    name: 'Tailwind',
    category: 'Frameworks & Libraries',
    path: siTailwindcss.path,
    hex: siTailwindcss.hex,
    keywords: ['tailwind', 'tailwindcss', 'css', 'styling', 'ui'],
  },
  {
    id: 'tech-vite',
    name: 'Vite',
    category: 'Frameworks & Libraries',
    path: siVite.path,
    hex: siVite.hex,
    keywords: ['vite', 'bundler', 'build', 'frontend'],
  },
  {
    id: 'tech-fastapi',
    name: 'FastAPI',
    category: 'Frameworks & Libraries',
    path: siFastapi.path,
    hex: siFastapi.hex,
    keywords: ['fastapi', 'python', 'api', 'rest', 'backend'],
  },
  {
    id: 'tech-django',
    name: 'Django',
    category: 'Frameworks & Libraries',
    path: siDjango.path,
    hex: siDjango.hex,
    darkMono: true,
    keywords: ['django', 'python', 'web', 'backend'],
  },
  {
    id: 'tech-springboot',
    name: 'Spring Boot',
    category: 'Frameworks & Libraries',
    path: siSpringboot.path,
    hex: siSpringboot.hex,
    keywords: ['spring', 'springboot', 'java', 'microservice'],
  },
  {
    id: 'tech-graphql',
    name: 'GraphQL',
    category: 'Frameworks & Libraries',
    path: siGraphql.path,
    hex: siGraphql.hex,
    keywords: ['graphql', 'api', 'query', 'schema'],
  },
  {
    id: 'tech-socketio',
    name: 'Socket.IO',
    category: 'Frameworks & Libraries',
    path: siSocketdotio.path,
    hex: siSocketdotio.hex,
    darkMono: true,
    keywords: ['socket', 'socketio', 'websocket', 'realtime'],
  },
  {
    id: 'tech-prisma',
    name: 'Prisma',
    category: 'Frameworks & Libraries',
    path: siPrisma.path,
    hex: siPrisma.hex,
    darkMono: true,
    keywords: ['prisma', 'orm', 'database', 'typescript'],
  },
  {
    id: 'tech-zod',
    name: 'Zod',
    category: 'Frameworks & Libraries',
    path: siZod.path,
    hex: siZod.hex,
    keywords: ['zod', 'validation', 'schema', 'typescript'],
  },
  {
    id: 'tech-pytorch',
    name: 'PyTorch',
    category: 'Frameworks & Libraries',
    path: siPytorch.path,
    hex: siPytorch.hex,
    keywords: ['pytorch', 'python', 'ml', 'ai', 'deep learning'],
  },
  {
    id: 'tech-tensorflow',
    name: 'TensorFlow',
    category: 'Frameworks & Libraries',
    path: siTensorflow.path,
    hex: siTensorflow.hex,
    keywords: ['tensorflow', 'ml', 'ai', 'python', 'neural'],
  },
  {
    id: 'tech-pandas',
    name: 'Pandas',
    category: 'Frameworks & Libraries',
    path: siPandas.path,
    hex: siPandas.hex,
    darkMono: true,
    keywords: ['pandas', 'python', 'data', 'dataframe', 'analytics'],
  },
  {
    id: 'tech-sklearn',
    name: 'Scikit-learn',
    category: 'Frameworks & Libraries',
    path: siScikitlearn.path,
    hex: siScikitlearn.hex,
    keywords: ['scikit', 'sklearn', 'machine learning', 'python', 'ml'],
  },
  {
    id: 'tech-jest',
    name: 'Jest',
    category: 'Frameworks & Libraries',
    path: siJest.path,
    hex: siJest.hex,
    keywords: ['jest', 'testing', 'unit test', 'javascript'],
  },

  // Databases & Messaging
  {
    id: 'tech-mongodb',
    name: 'MongoDB',
    category: 'Databases & Messaging',
    path: siMongodb.path,
    hex: siMongodb.hex,
    keywords: ['mongodb', 'mongo', 'nosql', 'database', 'mongoose', 'db'],
  },
  {
    id: 'tech-postgresql',
    name: 'PostgreSQL',
    category: 'Databases & Messaging',
    path: siPostgresql.path,
    hex: siPostgresql.hex,
    keywords: ['postgres', 'postgresql', 'sql', 'database', 'db'],
  },
  {
    id: 'tech-mysql',
    name: 'MySQL',
    category: 'Databases & Messaging',
    path: siMysql.path,
    hex: siMysql.hex,
    keywords: ['mysql', 'sql', 'database', 'db'],
  },
  {
    id: 'tech-redis',
    name: 'Redis',
    category: 'Databases & Messaging',
    path: siRedis.path,
    hex: siRedis.hex,
    keywords: ['redis', 'cache', 'memory', 'pubsub', 'db'],
  },
  {
    id: 'tech-sqlite',
    name: 'SQLite',
    category: 'Databases & Messaging',
    path: siSqlite.path,
    hex: siSqlite.hex,
    darkMono: true,
    keywords: ['sqlite', 'sql', 'embedded', 'database', 'db'],
  },
  {
    id: 'tech-firebase',
    name: 'Firebase',
    category: 'Databases & Messaging',
    path: siFirebase.path,
    hex: siFirebase.hex,
    keywords: ['firebase', 'firestore', 'auth', 'google', 'db'],
  },
  {
    id: 'tech-supabase',
    name: 'Supabase',
    category: 'Databases & Messaging',
    path: siSupabase.path,
    hex: siSupabase.hex,
    keywords: ['supabase', 'postgres', 'auth', 'backend', 'db'],
  },
  {
    id: 'tech-elastic',
    name: 'Elastic',
    category: 'Databases & Messaging',
    path: siElasticsearch.path,
    hex: siElasticsearch.hex,
    darkMono: true,
    keywords: ['elasticsearch', 'elastic', 'search', 'logs', 'db'],
  },
  {
    id: 'tech-kafka',
    name: 'Kafka',
    category: 'Databases & Messaging',
    path: siApachekafka.path,
    hex: siApachekafka.hex,
    darkMono: true,
    keywords: ['kafka', 'apache', 'queue', 'stream', 'events', 'broker'],
  },
  {
    id: 'tech-rabbitmq',
    name: 'RabbitMQ',
    category: 'Databases & Messaging',
    path: siRabbitmq.path,
    hex: siRabbitmq.hex,
    keywords: ['rabbitmq', 'amqp', 'queue', 'message', 'broker'],
  },

  // Cloud, DevOps & Tools
  {
    id: 'tech-docker',
    name: 'Docker',
    category: 'Cloud, DevOps & Tools',
    path: siDocker.path,
    hex: siDocker.hex,
    keywords: ['docker', 'container', 'devops', 'image'],
  },
  {
    id: 'tech-kubernetes',
    name: 'Kubernetes',
    category: 'Cloud, DevOps & Tools',
    path: siKubernetes.path,
    hex: siKubernetes.hex,
    keywords: ['kubernetes', 'k8s', 'cluster', 'orchestration', 'cloud'],
  },
  {
    id: 'tech-gcp',
    name: 'Google Cloud',
    category: 'Cloud, DevOps & Tools',
    path: siGooglecloud.path,
    hex: siGooglecloud.hex,
    keywords: ['gcp', 'google cloud', 'cloud', 'infra'],
  },
  {
    id: 'tech-cloudflare',
    name: 'Cloudflare',
    category: 'Cloud, DevOps & Tools',
    path: siCloudflare.path,
    hex: siCloudflare.hex,
    keywords: ['cloudflare', 'cdn', 'dns', 'edge', 'waf', 'workers'],
  },
  {
    id: 'tech-vercel',
    name: 'Vercel',
    category: 'Cloud, DevOps & Tools',
    path: siVercel.path,
    hex: siVercel.hex,
    darkMono: true,
    keywords: ['vercel', 'hosting', 'deploy', 'edge', 'nextjs'],
  },
  {
    id: 'tech-git',
    name: 'Git',
    category: 'Cloud, DevOps & Tools',
    path: siGit.path,
    hex: siGit.hex,
    keywords: ['git', 'vcs', 'branch', 'commit'],
  },
  {
    id: 'tech-github',
    name: 'GitHub',
    category: 'Cloud, DevOps & Tools',
    path: siGithub.path,
    hex: siGithub.hex,
    darkMono: true,
    keywords: ['github', 'repo', 'ci', 'actions', 'git'],
  },
  {
    id: 'tech-linux',
    name: 'Linux',
    category: 'Cloud, DevOps & Tools',
    path: siLinux.path,
    hex: siLinux.hex,
    badgeBg: '#0f172a',
    keywords: ['linux', 'ubuntu', 'os', 'server', 'shell'],
  },
  {
    id: 'tech-nginx',
    name: 'NGINX',
    category: 'Cloud, DevOps & Tools',
    path: siNginx.path,
    hex: siNginx.hex,
    keywords: ['nginx', 'proxy', 'load balancer', 'gateway', 'web server'],
  },
  {
    id: 'tech-postman',
    name: 'Postman',
    category: 'Cloud, DevOps & Tools',
    path: siPostman.path,
    hex: siPostman.hex,
    keywords: ['postman', 'api', 'rest', 'testing'],
  },
  {
    id: 'tech-npm',
    name: 'npm',
    category: 'Cloud, DevOps & Tools',
    path: siNpm.path,
    hex: siNpm.hex,
    keywords: ['npm', 'package', 'node', 'registry', 'library'],
  },
];

export const TECH_ICON_BY_ID: Record<TechShapeId, TechIconEntry> = TECH_ICONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TechShapeId, TechIconEntry>
);

interface BuildCardOptions {
  x: number;
  y: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

/**
 * Renders a technology or library icon as a clean connectable Architecture Card node
 * containing a crisp vector brand badge and editable title (+ optional sublabel).
 */
export function createTechArchitectureCard(
  spec: TechIconEntry,
  {
    x,
    y,
    fill = 'transparent',
    stroke = '#6366f1',
    strokeWidth = 2,
    label: customLabel,
    sublabel,
  }: BuildCardOptions
): FabricObject {
  const cardFill = fill === 'transparent' ? '#ffffff' : fill;
  const titleText = (customLabel ?? spec.name).trim() || spec.name;
  const cleanSub = sublabel?.trim();

  const cardWidth = cleanSub ? 172 : 152;
  const textWidth = cleanSub ? 152 : 132;
  const titleFontSize = cleanSub
    ? titleText.length > 17
      ? 11.5
      : 12.5
    : titleText.length > 16
      ? 11.5
      : 13;

  const badgeTop = cleanSub ? -25 : -15;
  const titleObj = new Textbox(titleText, {
    id: nanoid(8),
    left: 0,
    top: 29,
    width: textWidth,
    fontSize: titleFontSize,
    fontWeight: '700',
    fontFamily: 'Plus Jakarta Sans',
    fill: '#0f172a',
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    preserveFill: true,
  } as any);

  let cardHeight = 108;
  let shiftY = 0;
  let subObj: Textbox | null = null;

  if (cleanSub) {
    subObj = new Textbox(cleanSub, {
      id: nanoid(8),
      left: 0,
      top: 40,
      width: textWidth,
      fontSize: 10.5,
      fontWeight: '500',
      fontFamily: 'Plus Jakarta Sans',
      fill: '#64748b',
      textAlign: 'center',
      originX: 'center',
      originY: 'center',
      preserveFill: true,
    } as any);

    const titleH = titleObj.height || 15;
    const subH = subObj.height || 13;
    const titleTop = badgeTop + 26 + 10 + titleH / 2;
    const subTop = titleTop + titleH / 2 + 5 + subH / 2;
    const contentTop = badgeTop - 26 - 12;
    const contentBottom = subTop + subH / 2 + 12;

    cardHeight = Math.max(124, Math.ceil(contentBottom - contentTop));
    // Re-center vertically so content stays balanced around local y = 0
    shiftY = -(contentTop + contentBottom) / 2;

    titleObj.set({ top: titleTop + shiftY });
    subObj.set({ top: subTop + shiftY });
  }

  const cardBg = new Rect({
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: cardWidth,
    height: cardHeight,
    rx: 12,
    ry: 12,
    fill: cardFill,
    stroke,
    strokeWidth,
    strokeUniform: true,
  } as any);

  const iconBadge = new Rect({
    id: nanoid(8),
    left: 0,
    top: badgeTop + shiftY,
    originX: 'center',
    originY: 'center',
    width: 52,
    height: 52,
    rx: 12,
    ry: 12,
    fill: spec.badgeBg || '#f1f5f9',
    stroke: 'transparent',
    strokeWidth: 0,
    preserveFill: true,
    isRough: false,
  } as any);

  const logoPath = new FabricPath(spec.path, {
    id: nanoid(8),
    left: 0,
    top: badgeTop + shiftY,
    originX: 'center',
    originY: 'center',
    fill: `#${spec.hex}`,
    stroke: 'transparent',
    strokeWidth: 0,
    preserveFill: true,
    isRough: false,
  } as any);

  const maxIconDim = 32;
  const pathScale = maxIconDim / Math.max(logoPath.width || 24, logoPath.height || 24);
  logoPath.set({
    scaleX: pathScale,
    scaleY: pathScale,
    left: 0,
    top: badgeTop + shiftY,
  });

  const children: FabricObject[] = subObj
    ? [cardBg, iconBadge, logoPath, titleObj, subObj]
    : [cardBg, iconBadge, logoPath, titleObj];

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
  return group;
}
