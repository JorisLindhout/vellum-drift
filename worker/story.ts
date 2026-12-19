import type { StoryRequest, StoryResponse } from '../shared/types';

export interface WorkersAiBinding {
  run(
    model: string,
    inputs: {
      messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
      max_tokens?: number;
      temperature?: number;
    }
  ): Promise<{ response?: string } | string>;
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

export class StoryGenerationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function extractText(result: unknown): string {
  if (typeof result === 'string') return result.trim();
  if (result && typeof result === 'object') {
    const obj = result as Record<string, unknown>;
    if (typeof obj.response === 'string') return obj.response.trim();
    if (
      obj.result &&
      typeof obj.result === 'object' &&
      typeof (obj.result as Record<string, unknown>).response === 'string'
    ) {
      return ((obj.result as Record<string, unknown>).response as string).trim();
    }
  }
  return '';
}

export async function generateStoryScene(
  req: StoryRequest,
  env: StoryEnv
): Promise<StoryResponse> {
  const model = env.WORKERS_AI_MODEL?.trim() || DEFAULT_MODEL;
  const maxTokens = Math.max(220, Math.min(700, req.maxTokens ?? 480));
  const messages = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    { role: 'user' as const, content: req.prompt },
  ];

  // 1. Prefer Cloudflare Workers AI binding when running on Cloudflare Workers
  if (env.AI && typeof env.AI.run === 'function') {
    try {
      const output = await env.AI.run(model, {
        messages,
        max_tokens: maxTokens,
        temperature: 0.85,
      });
      const scene = extractText(output);
      if (!scene) {
        throw new StoryGenerationError(
          'STORY_EMPTY_RESPONSE',
          'The story model returned an empty page. Try writing this stop again.',
          502
        );
      }
      return { scene, model };
    } catch (err) {
      if (err instanceof StoryGenerationError) throw err;
      console.error(`[story] Workers AI binding failed for ${model}:`, err);
      throw new StoryGenerationError(
        'STORY_MODEL_FAILED',
        'The story model could not write this page right now. Try again in a moment.',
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
          max_tokens: maxTokens,
          temperature: 0.85,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new StoryGenerationError(
          'STORY_MODEL_FAILED',
          'The story model could not write this page right now. Check your Cloudflare AI credentials and try again.',
          502
        );
      }

      const payload = (await response.json()) as unknown;
      const scene = extractText(payload);
      if (!scene) {
        throw new StoryGenerationError(
          'STORY_EMPTY_RESPONSE',
          'The story model returned an empty page. Try writing this stop again.',
          502
        );
      }
      return { scene, model };
    } catch (err) {
      if (err instanceof StoryGenerationError) throw err;
      console.error(`[story] Workers AI REST call failed for ${model}:`, err);
      throw new StoryGenerationError(
        'STORY_MODEL_FAILED',
        'The story model could not be reached in time. Try writing this stop again.',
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
