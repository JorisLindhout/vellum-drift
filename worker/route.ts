import type { RouteResponse } from '../shared/types';
import { OSM_ATTRIBUTION } from './places';

interface OsrmRoutePayload {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      type: string;
      coordinates?: [number, number][];
    };
  }>;
}

const routeCache = new Map<string, { expiresAt: number; data: RouteResponse }>();
const ROUTE_CACHE_TTL_MS = 5 * 60 * 1000;

export async function lookupWalkingRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  routingBaseUrl: string
): Promise<RouteResponse> {
  const key = `${fromLat.toFixed(4)},${fromLng.toFixed(4)}->${toLat.toFixed(4)},${toLng.toFixed(4)}`;
  const now = Date.now();
  const cached = routeCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const base = routingBaseUrl.replace(/\/+$/, '');
  const url = `${base}/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'VellumDriftPrototype/0.1 (personal walking fiction prototype)',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { route: null, unavailable: true, attribution: OSM_ATTRIBUTION };
    }

    const payload = (await response.json()) as OsrmRoutePayload;
    const first = payload.routes?.[0];
    const coords = first?.geometry?.coordinates;

    if (!first || !Array.isArray(coords) || coords.length < 2) {
      return { route: null, unavailable: true, attribution: OSM_ATTRIBUTION };
    }

    const result: RouteResponse = {
      route: {
        coordinates: coords,
        distanceMeters: Math.round(first.distance),
        durationSeconds: Math.round(first.duration),
      },
      unavailable: false,
      attribution: OSM_ATTRIBUTION,
    };

    routeCache.set(key, { expiresAt: now + ROUTE_CACHE_TTL_MS, data: result });
    return result;
  } catch {
    return { route: null, unavailable: true, attribution: OSM_ATTRIBUTION };
  } finally {
    clearTimeout(timeout);
  }
}
