import { z } from 'zod';

const VALID_SHAPES = new Set([
  'rect',
  'circle',
  'diamond',
  'terminator',
  'process',
  'parallelogram',
  'hexagon',
  'document',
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
  'tech-nodejs',
  'tech-python',
  'tech-javascript',
  'tech-typescript',
  'tech-java',
  'tech-go',
  'tech-rust',
  'tech-cpp',
  'tech-react',
  'tech-nextjs',
  'tech-vue',
  'tech-angular',
  'tech-express',
  'tech-tailwind',
  'tech-vite',
  'tech-fastapi',
  'tech-django',
  'tech-springboot',
  'tech-graphql',
  'tech-socketio',
  'tech-prisma',
  'tech-zod',
  'tech-pytorch',
  'tech-tensorflow',
  'tech-pandas',
  'tech-sklearn',
  'tech-jest',
  'tech-mongodb',
  'tech-postgresql',
  'tech-mysql',
  'tech-redis',
  'tech-sqlite',
  'tech-firebase',
  'tech-supabase',
  'tech-elastic',
  'tech-kafka',
  'tech-rabbitmq',
  'tech-docker',
  'tech-kubernetes',
  'tech-gcp',
  'tech-cloudflare',
  'tech-vercel',
  'tech-git',
  'tech-github',
  'tech-linux',
  'tech-nginx',
  'tech-postman',
  'tech-npm',
]);

const VALID_TONES = ['indigo', 'sky', 'emerald', 'amber', 'violet', 'rose', 'slate'] as const;

const aiNodeSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  kind: z.string().trim().min(1).max(40),
  layer: z.number().int().min(0).max(10),
  order: z.number().int().min(0).max(10).optional().default(0),
  tone: z.enum(VALID_TONES).optional().default('indigo'),
});

const aiEdgeSchema = z.object({
  from: z.string().min(1).max(40),
  to: z.string().min(1).max(40),
  label: z.string().trim().max(32).optional(),
});

export const aiTopologySchema = z.object({
  title: z.string().trim().min(1).max(80),
  direction: z.enum(['LR', 'TB']).default('LR'),
  nodes: z.array(aiNodeSchema).min(1).max(18),
  edges: z.array(aiEdgeSchema).max(32).default([]),
});

export type AIDiagramTopology = z.infer<typeof aiTopologySchema>;

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    direction: { type: 'STRING', enum: ['LR', 'TB'] },
    nodes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          label: { type: 'STRING' },
          kind: { type: 'STRING' },
          layer: { type: 'INTEGER' },
          order: { type: 'INTEGER' },
          tone: {
            type: 'STRING',
            enum: ['indigo', 'sky', 'emerald', 'amber', 'violet', 'rose', 'slate'],
          },
        },
        required: ['id', 'label', 'kind', 'layer', 'order', 'tone'],
      },
    },
    edges: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          from: { type: 'STRING' },
          to: { type: 'STRING' },
          label: { type: 'STRING' },
        },
        required: ['from', 'to'],
      },
    },
  },
  required: ['title', 'direction', 'nodes', 'edges'],
};

const SYSTEM_INSTRUCTION = `You are a software architecture and flowchart diagram planner for an interactive whiteboard.
Convert the user's request into a clean, concise node-and-edge diagram JSON.

Rules:
1. Keep node labels concise (1-4 words, readable inside a diagram box).
2. Choose direction:
   - "LR" (Left-to-Right) for system architectures, APIs, cloud pipelines, or Kanban stages.
   - "TB" (Top-to-Bottom) for flowcharts, onboarding flows, and branching decision trees.
3. Assign layer (0, 1, 2...) sequentially along the flow direction, and order (0, 1, 2...) for parallel branches or multiple items inside the same layer.
4. Pick the best "kind" for each node ONLY from these allowed IDs:
   - Tech cards (prefer these whenever a specific technology, language, database, or cloud tool is mentioned!):
     tech-nodejs, tech-python, tech-javascript, tech-typescript, tech-java, tech-go, tech-rust, tech-cpp,
     tech-react, tech-nextjs, tech-vue, tech-angular, tech-express, tech-tailwind, tech-vite, tech-fastapi,
     tech-django, tech-springboot, tech-graphql, tech-socketio, tech-prisma, tech-zod, tech-pytorch,
     tech-tensorflow, tech-pandas, tech-sklearn, tech-jest, tech-mongodb, tech-postgresql, tech-mysql,
     tech-redis, tech-sqlite, tech-firebase, tech-supabase, tech-elastic, tech-kafka, tech-rabbitmq,
     tech-docker, tech-kubernetes, tech-gcp, tech-cloudflare, tech-vercel, tech-git, tech-github,
     tech-linux, tech-nginx, tech-postman, tech-npm
   - General architecture & flowchart shapes:
     rect, diamond (for decisions/conditions), terminator (start/end pills), circle, database, server, cloud, queue, browser, mobile, user-profile, user-team, user-admin, hexagon, document
5. Keep total nodes between 3 and 12 unless the prompt explicitly asks for more.
6. Ensure every edge "from" and "to" exactly matches a node "id". Add brief edge labels where helpful (e.g., "Yes", "No", "HTTPS", "SQL", "Pub/Sub").`;

const GEMINI_MODELS = [
  ...(process.env.GEMINI_MODEL?.trim() ? [process.env.GEMINI_MODEL.trim()] : []),
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];

async function callGeminiModel(model: string, apiKey: string, prompt: string): Promise<any> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Create a diagram for: ${prompt}` }],
        },
      ],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_RESPONSE_SCHEMA,
      },
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const errMsg = payload?.error?.message || `Gemini API failed with HTTP ${res.status}`;
    const err = new Error(errMsg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Gemini returned an empty response');
  }

  return JSON.parse(rawText);
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export async function generateDiagramWithGemini(prompt: string): Promise<{
  topology: AIDiagramTopology;
  model: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in .env') as Error & { code?: string };
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  let lastError: any = null;
  for (const model of GEMINI_MODELS) {
    try {
      const rawJson = await callGeminiModel(model, apiKey, prompt);
      const parsed = aiTopologySchema.parse(rawJson);

      // Sanitize node kinds & filter edges to valid node IDs
      const normalizedNodes = parsed.nodes.map((node) => ({
        ...node,
        kind: VALID_SHAPES.has(node.kind) ? node.kind : 'rect',
      }));
      const nodeIds = new Set(normalizedNodes.map((n) => n.id));
      const validEdges = parsed.edges.filter(
        (e) => nodeIds.has(e.from) && nodeIds.has(e.to) && e.from !== e.to
      );

      return {
        topology: {
          ...parsed,
          nodes: normalizedNodes,
          edges: validEdges,
        },
        model,
      };
    } catch (err: any) {
      lastError = err;
      // Retry secondary free model only on transient rate-limit / overload / not-found
      if (err?.status === 429 || err?.status === 503 || err?.status === 404) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Failed to generate diagram with Gemini');
}
