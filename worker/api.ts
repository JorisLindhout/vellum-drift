import type {
  ApiErrorResponse,
  SeedRequest,
  StoryRequest,
} from '../shared/types';
import { lookupPlaces } from './places';
import { lookupWalkingRoute } from './route';
import {
  generateSeedText,
  generateStoryScene,
  StoryGenerationError,
  type StoryEnv,
} from './story';

export interface WorkerEnv extends StoryEnv {
  GEOAPIFY_API_KEY?: string;
  ROUTING_API_URL?: string;
}

const DEFAULT_ROUTING_URL =
  'https://routing.openstreetmap.de/routed-foot/route/v1/foot';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function errorResponse(code: string, message: string, status: number): Response {
  const payload: ApiErrorResponse = { code, message };
  return jsonResponse(payload, status);
}

function parseNumber(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function handleApiRequest(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === '/api/health' && request.method === 'GET') {
    const modelConfigured = Boolean(
      env.AI || (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN)
    );
    return jsonResponse({ ok: true, modelConfigured });
  }

  if (path === '/api/places' && request.method === 'GET') {
    const lat = parseNumber(url.searchParams.get('lat'));
    const lng = parseNumber(url.searchParams.get('lng'));
    const radius = parseNumber(url.searchParams.get('radius')) ?? 450;

    if (
      lat === null ||
      lng === null ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return errorResponse(
        'INVALID_COORDINATES',
        'Location coordinates were missing or invalid. Take a fresh location fix and try again.',
        400
      );
    }

    try {
      if (!env.GEOAPIFY_API_KEY) {
        throw new Error('GEOAPIFY_API_KEY is not set');
      }
      const result = await lookupPlaces(lat, lng, radius, env.GEOAPIFY_API_KEY);
      return jsonResponse(result, 200);
    } catch (err) {
      console.error('[api/places] Geoapify lookup failed:', err);
      return errorResponse(
        'PLACES_LOOKUP_FAILED',
        'Nearby public map data could not be reached right now. Wait a moment and try again.',
        502
      );
    }
  }

  if (path === '/api/route' && request.method === 'GET') {
    const fromLat = parseNumber(url.searchParams.get('fromLat'));
    const fromLng = parseNumber(url.searchParams.get('fromLng'));
    const toLat = parseNumber(url.searchParams.get('toLat'));
    const toLng = parseNumber(url.searchParams.get('toLng'));

    if (
      fromLat === null ||
      fromLng === null ||
      toLat === null ||
      toLng === null
    ) {
      return errorResponse(
        'INVALID_ROUTE_PARAMS',
        'Route points were incomplete. Reopen directions to try again.',
        400
      );
    }

    const result = await lookupWalkingRoute(
      fromLat,
      fromLng,
      toLat,
      toLng,
      env.ROUTING_API_URL || DEFAULT_ROUTING_URL
    );
    return jsonResponse(result, 200);
  }

  if (path === '/api/story' && request.method === 'POST') {
    let body: StoryRequest;
    try {
      body = (await request.json()) as StoryRequest;
    } catch {
      return errorResponse(
        'INVALID_STORY_REQUEST',
        'The story request could not be read. Try stopping again.',
        400
      );
    }

    if (!body?.prompt || typeof body.prompt !== 'string' || body.prompt.trim().length < 20) {
      return errorResponse(
        'INVALID_STORY_REQUEST',
        'The story prompt was incomplete. Try stopping again.',
        400
      );
    }

    try {
      const result = await generateStoryScene(body, env);
      return jsonResponse(result, 200);
    } catch (err) {
      if (err instanceof StoryGenerationError) {
        return errorResponse(err.code, err.message, err.status);
      }
      return errorResponse(
        'STORY_MODEL_FAILED',
        'The story model could not write this page right now. Try again in a moment.',
        502
      );
    }
  }

  if (path === '/api/seed' && request.method === 'POST') {
    let body: SeedRequest;
    try {
      body = (await request.json()) as SeedRequest;
    } catch {
      return errorResponse(
        'INVALID_SEED_REQUEST',
        'The story premise request could not be read. Try starting the walk again.',
        400
      );
    }

    if (!body?.prompt || typeof body.prompt !== 'string' || body.prompt.trim().length < 20) {
      return errorResponse(
        'INVALID_SEED_REQUEST',
        'The story premise request was incomplete. Try starting the walk again.',
        400
      );
    }

    try {
      const result = await generateSeedText(body, env);
      return jsonResponse(result, 200);
    } catch (err) {
      if (err instanceof StoryGenerationError) {
        return errorResponse(err.code, err.message, err.status);
      }
      return errorResponse(
        'STORY_MODEL_FAILED',
        'The story model could not respond right now. Try again in a moment.',
        502
      );
    }
  }

  return errorResponse(
    'NOT_FOUND',
    'That endpoint does not exist. Return to the walk and try again.',
    404
  );
}
