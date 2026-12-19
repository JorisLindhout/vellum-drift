import type {
  SeedRequest,
  SeedResponse,
  StoryRequest,
  StoryResponse,
} from '../shared/types';

export interface WorkersAiBinding {
  run(
    model: string,
    inputs: {
      messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
      max_tokens?: number;
      temperature?: number;
    }
  ): Promise<unknown>;
}

export interface StoryEnv {
  AI?: WorkersAiBinding;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  WORKERS_AI_MODEL?: string;
}

const DEFAULT_MODEL = '@cf/meta/llama-3.1-8b-fast-v2';

const SYSTEM_PROMPT = [
  'You write one fantasy story scene in clear, evocative third-person English prose, set along real public streets.',
  'Follow the story of a fictional protagonist as an outside narrator (third-person limited).',
  'Never refer to "the player", "the reader", "the user", or "the walker", never use second-person ("you", "your") or first-person ("I", "my"), and never use game or tabletop terminology.',
  'Follow every constraint in the user prompt strictly.',
  'Keep the voice grounded in atmospheric low fantasy: concrete sensory details, quiet mystery, and clear narrative momentum.',
  'Never name a private home, house number, or real person, and never have a character enter private property or step into traffic.',
  'Return only the scene prose with no title, no markdown headers, and no preamble.',
].join(' ');

const SEED_SYSTEM_PROMPT = [
  'You invent the premise for one low-fantasy story set along real public streets.',
  'Reply with a single JSON object and nothing else: no markdown, no code fence, no commentary.',
  'Invent fresh, specific names and details. Never use stock fantasy names such as Elara, Kael, Lyra, Thorne, Mira, Silas, or Aria.',
  'Never use game or tabletop terminology, second-person ("you", "your"), or first-person ("I", "my").',
].join(' ');

export class StoryGenerationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function extractResponseValue(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object') {
    // Workers AI automatically parses JSON-shaped model outputs into objects in `response`.
    return JSON.stringify(value);
  }
  return '';
}

function extractChoicesText(obj: Record<string, unknown>): string {
  if (!Array.isArray(obj.choices) || obj.choices.length === 0) return '';
  const first = obj.choices[0] as Record<string, unknown> | undefined;
  if (!first || typeof first !== 'object') return '';
  if (first.message && typeof first.message === 'object') {
    const content = (first.message as Record<string, unknown>).content;
    if (typeof content === 'string') return content.trim();
  }
  if (typeof first.text === 'string') return first.text.trim();
  return '';
}

function extractText(result: unknown): string {
  if (typeof result === 'string') return result.trim();
  if (result && typeof result === 'object') {
    const obj = result as Record<string, unknown>;
    if ('response' in obj && obj.response !== undefined && obj.response !== null) {
      const text = extractResponseValue(obj.response);
      if (text) return text;
    }
    const choicesText = extractChoicesText(obj);
    if (choicesText) return choicesText;
    if (obj.result && typeof obj.result === 'object') {
      return extractText(obj.result);
    }
  }
  return '';
}

interface ModelCall {
  system: string;
  user: string;
  maxTokens: number;
  temperature: number;
  emptyMessage: string;
}

async function runModel(
  call: ModelCall,
  env: StoryEnv
): Promise<{ text: string; model: string }> {
  const model = env.WORKERS_AI_MODEL?.trim() || DEFAULT_MODEL;
  const messages = [
    { role: 'system' as const, content: call.system },
    { role: 'user' as const, content: call.user },
  ];

  // 1. Prefer Cloudflare Workers AI binding when running on Cloudflare Workers
  if (env.AI && typeof env.AI.run === 'function') {
    try {
      const output = await env.AI.run(model, {
        messages,
        max_tokens: call.maxTokens,
        temperature: call.temperature,
      });
      const text = extractText(output);
      if (!text) {
        throw new StoryGenerationError(
          'STORY_EMPTY_RESPONSE',
          call.emptyMessage,
          502
        );
      }
      return { text, model };
    } catch (err) {
      if (err instanceof StoryGenerationError) throw err;
      console.error(`[story] Workers AI binding failed for ${model}:`, err);
      throw new StoryGenerationError(
        'STORY_MODEL_FAILED',
        'The story model could not respond right now. Try again in a moment.',
        502
      );
    }
  }

  // 2. Local development fallback: Cloudflare Workers AI REST API using explicit env credentials
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();

  if (accountId && apiToken) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages,
          max_tokens: call.maxTokens,
          temperature: call.temperature,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new StoryGenerationError(
          'STORY_MODEL_FAILED',
          'The story model could not respond right now. Check your Cloudflare AI credentials and try again.',
          502
        );
      }

      const payload = (await response.json()) as unknown;
      const text = extractText(payload);
      if (!text) {
        throw new StoryGenerationError(
          'STORY_EMPTY_RESPONSE',
          call.emptyMessage,
          502
        );
      }
      return { text, model };
    } catch (err) {
      if (err instanceof StoryGenerationError) throw err;
      console.error(`[story] Workers AI REST call failed for ${model}:`, err);
      throw new StoryGenerationError(
        'STORY_MODEL_FAILED',
        'The story model could not be reached in time. Try again in a moment.',
        504
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  // 3. No credentials available: fail cleanly; never substitute a canned or template scene
  throw new StoryGenerationError(
    'STORY_MODEL_UNAVAILABLE',
    'No story model is configured in this local environment. Add Cloudflare Workers AI credentials and try again.',
    503
  );
}

export async function generateStoryScene(
  req: StoryRequest,
  env: StoryEnv
): Promise<StoryResponse> {
  const maxTokens = Math.max(220, Math.min(700, req.maxTokens ?? 480));
  const { text, model } = await runModel(
    {
      system: SYSTEM_PROMPT,
      user: req.prompt,
      maxTokens,
      temperature: 0.85,
      emptyMessage: 'The story model returned an empty page. Try writing this stop again.',
    },
    env
  );
  return { scene: text, model };
}

// Returns raw model text for a walk's story premise. The client parses and validates it.
export async function generateSeedText(
  req: SeedRequest,
  env: StoryEnv
): Promise<SeedResponse> {
  const { text, model } = await runModel(
    {
      system: SEED_SYSTEM_PROMPT,
      user: req.prompt,
      maxTokens: 420,
      temperature: 0.85,
      emptyMessage: 'The story model returned an empty premise. Try starting the walk again.',
    },
    env
  );
  return { text, model };
}
