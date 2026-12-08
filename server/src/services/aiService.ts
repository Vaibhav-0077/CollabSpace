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
  sublabel: z.string().trim().max(48).optional(),
  kind: z.string().trim().min(1).max(40),
  layer: z.number().int().min(0).max(12),
  order: z.number().int().min(0).max(12).optional().default(0),
  tone: z.enum(VALID_TONES).optional().default('indigo'),
});

const aiEdgeSchema = z.object({
  from: z.string().min(1).max(40),
  to: z.string().min(1).max(40),
  label: z.string().trim().max(32).optional(),
});

const aiZoneSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().trim().min(1).max(48),
  layers: z.array(z.number().int().min(0).max(12)).min(1).max(8),
  tone: z.enum(VALID_TONES).optional().default('indigo'),
});

export const aiTopologySchema = z.object({
  title: z.string().trim().min(1).max(80),
  direction: z.enum(['LR', 'TB']).default('LR'),
  zones: z.array(aiZoneSchema).max(6).optional().default([]),
  nodes: z.array(aiNodeSchema).min(1).max(24),
  edges: z.array(aiEdgeSchema).max(45).default([]),
});

export type AIDiagramTopology = z.infer<typeof aiTopologySchema>;

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    direction: { type: 'STRING', enum: ['LR', 'TB'] },
    zones: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          layers: {
            type: 'ARRAY',
            items: { type: 'INTEGER' },
          },
          tone: {
            type: 'STRING',
            enum: ['indigo', 'sky', 'emerald', 'amber', 'violet', 'rose', 'slate'],
          },
        },
        required: ['id', 'title', 'layers', 'tone'],
      },
    },
    nodes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          label: { type: 'STRING' },
          sublabel: { type: 'STRING' },
          kind: { type: 'STRING' },
          layer: { type: 'INTEGER' },
          order: { type: 'INTEGER' },
          tone: {
            type: 'STRING',
            enum: ['indigo', 'sky', 'emerald', 'amber', 'violet', 'rose', 'slate'],
          },
        },
        required: ['id', 'label', 'sublabel', 'kind', 'layer', 'order', 'tone'],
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
  required: ['title', 'direction', 'zones', 'nodes', 'edges'],
};

const SYSTEM_INSTRUCTION = `You are a Principal Solutions Architect designing clear, medium-level technical diagrams and flowcharts for an interactive collaborative whiteboard.

IMPORTANT: Do NOT generate an oversimplified 4-node toy diagram unless the user explicitly asks for a minimal sketch. Always produce a well-structured, realistic MEDIUM-LEVEL architecture or workflow with **9 to 14 nodes** across **4 to 6 layers**, organized into **3 or 4 logical zones**, and connected by **10 to 18 labeled edges**!

Design Guidelines:
1. **Rich Node Details**:
   - "label": concise component name (1-4 words, e.g. "API Gateway", "Auth Service", "Redis Cache").
   - "sublabel": crisp role/tech note (2-5 words, e.g. "Rate Limit & JWT", "Async Event Stream", "Read Replicas & Backup").
2. **Realistic Medium-Level Structure**:
   - For **System / Web / Cloud / SaaS Architectures** ("direction": "LR"):
     - Layer 0 (Client): End users / Browser / Mobile clients (e.g. Web Client, Mobile App)
     - Layer 1 (Edge & Security): CDN / WAF / Load Balancer / API Gateway
     - Layer 2 (Core Services): Break backend into 2-3 parallel responsibilities (e.g. Auth Service, Core API Service, AI/Worker Service)
     - Layer 3 (Messaging / Cache / Processing): Cache (Redis) + Async Broker/Queue (Kafka / RabbitMQ) + Background Worker
     - Layer 4 (Persistence & Observability): Primary DB + Secondary/Search/Analytics DB + Logging/Container Runtime
     - Group these layers cleanly into 3-4 "zones" (e.g. "Client & Edge", "Application Services", "Async & Cache", "Data & Infrastructure").
   - For **Flowcharts / Decisions / User Workflows** ("direction": "TB"):
     - Include Start terminator -> Input/Action steps -> 2-3 conditional Diamond decisions -> True/False parallel branches, error handling / retry loop edge back to earlier step, and End terminator(s).
     - Use 2-3 "zones" for stages (e.g. "Entry & Validation", "Processing & Decisions", "Completion & Alerts").
   - For **ML / AI / Data Pipelines**:
     - Include Data Sources, Ingestion/Queue, Preprocessing, Feature/Vector Store, Model Training/Inference, API Serving, and Evaluation/Storage.
3. **Layout Coordinates via (layer, order)**:
   - "layer" increases along the main flow direction (0, 1, 2, 3, 4...).
   - "order" spreads parallel branches cleanly inside the same layer (0, 1, 2...; keep <= 3 nodes per layer for readability).
   - Every layer index appearing in "zones[].layers" must be contiguous (e.g. [0, 1], [2], [3, 4]) and no two zones should share the same layer.
4. **Pick "kind" ONLY from these exact allowed IDs**:
   - Tech cards (prefer these whenever a specific language, framework, database, queue, or DevOps tool fits!):
     tech-nodejs, tech-python, tech-javascript, tech-typescript, tech-java, tech-go, tech-rust, tech-cpp,
     tech-react, tech-nextjs, tech-vue, tech-angular, tech-express, tech-tailwind, tech-vite, tech-fastapi,
     tech-django, tech-springboot, tech-graphql, tech-socketio, tech-prisma, tech-zod, tech-pytorch,
     tech-tensorflow, tech-pandas, tech-sklearn, tech-jest, tech-mongodb, tech-postgresql, tech-mysql,
     tech-redis, tech-sqlite, tech-firebase, tech-supabase, tech-elastic, tech-kafka, tech-rabbitmq,
     tech-docker, tech-kubernetes, tech-gcp, tech-cloudflare, tech-vercel, tech-git, tech-github,
     tech-linux, tech-nginx, tech-postman, tech-npm
   - General architecture & flowchart shapes:
     rect, diamond (decision/condition), terminator (start/end pill), circle, database, server, cloud, queue, browser, mobile, user-profile, user-team, user-admin, hexagon, document
5. **Edges**: Connect components meaningfully with short labels ("HTTPS", "JWT Check", "Publish", "Cache Hit", "Persist", "Yes", "No", "Retry"). Every "from" and "to" must match a node "id".`;

interface GeminiAttempt {
  model: string;
  disableThinking: boolean;
  timeoutMs: number;
}

const GEMINI_ATTEMPTS: GeminiAttempt[] = [
  ...(process.env.GEMINI_MODEL?.trim()
    ? [{ model: process.env.GEMINI_MODEL.trim(), disableThinking: false, timeoutMs: 25000 }]
    : []),
  { model: 'gemini-3-flash-preview', disableThinking: true, timeoutMs: 22000 },
  { model: 'gemini-flash-lite-latest', disableThinking: false, timeoutMs: 18000 },
  { model: 'gemini-flash-latest', disableThinking: true, timeoutMs: 18000 },
];

async function callGeminiModel(
  attempt: GeminiAttempt,
  apiKey: string,
  prompt: string
): Promise<any> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${attempt.model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig: Record<string, any> = {
    temperature: 0.45,
    maxOutputTokens: 4096,
    responseMimeType: 'application/json',
    responseSchema: GEMINI_RESPONSE_SCHEMA,
  };
  if (attempt.disableThinking) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(attempt.timeoutMs),
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Design a medium-level, detailed diagram (around 9-14 components with zones, sublabels, parallel branches, and labeled connections) for: ${prompt}`,
              },
            ],
          },
        ],
        generationConfig,
      }),
    });
  } catch (networkErr: any) {
    const err = new Error(networkErr?.message || 'Gemini request timed out') as Error & { status?: number };
    if (networkErr?.name === 'TimeoutError' || networkErr?.name === 'AbortError') {
      err.status = 504;
    }
    throw err;
  }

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
  for (const attempt of GEMINI_ATTEMPTS) {
    try {
      const rawJson = await callGeminiModel(attempt, apiKey, prompt);
      const parsed = aiTopologySchema.parse(rawJson);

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
        model: attempt.model,
      };
    } catch (err: any) {
      lastError = err;
      if (
        err?.status === 400 ||
        err?.status === 404 ||
        err?.status === 429 ||
        err?.status === 503 ||
        err?.status === 504
      ) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Failed to generate diagram with Gemini');
}
