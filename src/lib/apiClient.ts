import type {
  ApiErrorResponse,
  PlacesResponse,
  RouteResponse,
  SeedRequest,
  SeedResponse,
  StoryRequest,
  StoryResponse,
} from '../../shared/types';

export class ClientApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function assertOnline(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ClientApiError(
      'OFFLINE',
      'Your phone appears to be offline right now. Reconnect to a network and try again.',
      0
    );
  }
}

async function parseError(
  response: Response,
  fallbackMessage: string
): Promise<ClientApiError> {
  try {
    const data = (await response.json()) as Partial<ApiErrorResponse>;
    if (data?.message && typeof data.message === 'string') {
      return new ClientApiError(
        data.code || 'API_ERROR',
        data.message,
        response.status
      );
    }
  } catch {
    // Ignore JSON parse failures and use plain fallback sentence
  }
  return new ClientApiError('API_ERROR', fallbackMessage, response.status);
}

export async function fetchPlaces(
  lat: number,
  lng: number,
  radius = 450
): Promise<PlacesResponse> {
  assertOnline();
  try {
    const url = `/api/places?lat=${encodeURIComponent(lat.toFixed(6))}&lng=${encodeURIComponent(lng.toFixed(6))}&radius=${encodeURIComponent(radius)}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw await parseError(
        response,
        'Nearby public map data could not be loaded. Wait a moment and try again.'
      );
    }
    return (await response.json()) as PlacesResponse;
  } catch (err) {
    if (err instanceof ClientApiError) throw err;
    throw new ClientApiError(
      'NETWORK_ERROR',
      'Could not reach the map lookup service. Check your connection and try again.',
      0
    );
  }
}

export async function fetchWalkingRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RouteResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      route: null,
      unavailable: true,
      attribution: '© OpenStreetMap contributors',
    };
  }
  try {
    const url = `/api/route?fromLat=${encodeURIComponent(fromLat.toFixed(6))}&fromLng=${encodeURIComponent(fromLng.toFixed(6))}&toLat=${encodeURIComponent(toLat.toFixed(6))}&toLng=${encodeURIComponent(toLng.toFixed(6))}`;
    const response = await fetch(url);
    if (!response.ok) {
      return {
        route: null,
        unavailable: true,
        attribution: '© OpenStreetMap contributors',
      };
    }
    return (await response.json()) as RouteResponse;
  } catch {
    return {
      route: null,
      unavailable: true,
      attribution: '© OpenStreetMap contributors',
    };
  }
}

export async function fetchQuestSeedText(
  payload: SeedRequest
): Promise<SeedResponse> {
  assertOnline();
  try {
    const response = await fetch('/api/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw await parseError(
        response,
        'The story premise could not be written right now. Try starting the walk again.'
      );
    }
    return (await response.json()) as SeedResponse;
  } catch (err) {
    if (err instanceof ClientApiError) throw err;
    throw new ClientApiError(
      'NETWORK_ERROR',
      'The connection dropped while preparing this walk. Reconnect and try again.',
      0
    );
  }
}

export async function fetchStoryScene(
  payload: StoryRequest
): Promise<StoryResponse> {
  assertOnline();
  try {
    const response = await fetch('/api/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw await parseError(
        response,
        'The story page could not be written right now. Try stopping again.'
      );
    }
    return (await response.json()) as StoryResponse;
  } catch (err) {
    if (err instanceof ClientApiError) throw err;
    throw new ClientApiError(
      'NETWORK_ERROR',
      'The connection dropped while writing this page. Reconnect and try again.',
      0
    );
  }
}
