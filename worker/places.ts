import type { AmbienceLabel, PlacesResponse, PublicAnchor } from '../shared/types';

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface CacheEntry {
  expiresAt: number;
  data: PlacesResponse;
}

const placesCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 200;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function cacheKey(lat: number, lng: number, radius: number): string {
  // ~55m grid rounding to share nearby lookups without over-querying Overpass
  return `${lat.toFixed(3)}:${lng.toFixed(3)}:${radius}`;
}

export function isPrivateOrUnsafeElement(tags: Record<string, string>): boolean {
  if (tags.access === 'private' || tags.access === 'no') return true;
  if (tags['addr:housenumber']) return true;
  if (
    tags.building &&
    [
      'house',
      'residential',
      'apartments',
      'detached',
      'semidetached_house',
      'terrace',
      'bungalow',
      'dormitory',
      'cabin',
    ].includes(tags.building)
  ) {
    return true;
  }
  if (
    tags.highway &&
    ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'service'].includes(
      tags.highway
    )
  ) {
    if (tags.service === 'driveway' || tags.service === 'parking_aisle') {
      return true;
    }
    if (tags.highway !== 'service') return true;
  }
  return false;
}

export function classifyAnchor(
  tags: Record<string, string>,
  lat: number,
  lng: number,
  id: string,
  distanceMeters: number
): PublicAnchor | null {
  if (isPrivateOrUnsafeElement(tags)) return null;

  const rawName = tags.name?.trim();

  // Bridges
  if (tags.bridge === 'yes' || tags.man_made === 'bridge') {
    return {
      id,
      name: rawName || 'the footbridge',
      kind: 'bridge',
      lat,
      lng,
      ambience: 'bridge',
      distanceMeters,
      isDestinationCandidate: true,
      isResidential: false,
    };
  }

  // Parks & green public grounds
  if (
    tags.leisure &&
    ['park', 'garden', 'common', 'nature_reserve', 'playground'].includes(
      tags.leisure
    )
  ) {
    return {
      id,
      name: rawName || `the ${tags.leisure.replace('_', ' ')}`,
      kind: tags.leisure,
      lat,
      lng,
      ambience: 'park edge',
      distanceMeters,
      isDestinationCandidate: true,
      isResidential: false,
    };
  }

  // Waterfronts
  if (tags.natural === 'water' || tags.waterway) {
    return {
      id,
      name: rawName || 'the water edge',
      kind: 'waterfront',
      lat,
      lng,
      ambience: 'waterfront',
      distanceMeters,
      isDestinationCandidate: Boolean(rawName),
      isResidential: false,
    };
  }

  // Public squares / plazas
  if (tags.place === 'square' || tags.highway === 'pedestrian') {
    return {
      id,
      name: rawName || 'the public square',
      kind: 'square',
      lat,
      lng,
      ambience: 'public square',
      distanceMeters,
      isDestinationCandidate: true,
      isResidential: false,
    };
  }

  // Marketplaces & public gathering amenities
  if (
    tags.amenity &&
    [
      'marketplace',
      'fountain',
      'library',
      'townhall',
      'community_centre',
      'bench',
      'shelter',
      'drinking_water',
      'place_of_worship',
    ].includes(tags.amenity)
  ) {
    const isMarket = tags.amenity === 'marketplace';
    const isMinor = ['bench', 'drinking_water', 'shelter'].includes(tags.amenity);
    const label = tags.amenity.replace(/_/g, ' ');
    return {
      id,
      name: rawName || `the ${label}`,
      kind: tags.amenity,
      lat,
      lng,
      ambience: isMarket ? 'market edge' : 'civic corner',
      distanceMeters,
      isDestinationCandidate: !isMinor || Boolean(rawName),
      isResidential: false,
    };
  }

  // Tourism / historic public points
  if (
    (tags.tourism && ['viewpoint', 'artwork', 'information'].includes(tags.tourism)) ||
    (tags.historic && ['monument', 'memorial', 'wayside_cross', 'ruins'].includes(tags.historic))
  ) {
    const kind = tags.tourism || tags.historic || 'landmark';
    return {
      id,
      name: rawName || `the ${kind.replace(/_/g, ' ')}`,
      kind,
      lat,
      lng,
      ambience: 'civic corner',
      distanceMeters,
      isDestinationCandidate: true,
      isResidential: false,
    };
  }

  // Transit stops (public ground where a person can stand)
  if (
    tags.highway === 'bus_stop' ||
    tags.public_transport === 'platform' ||
    tags.railway === 'tram_stop' ||
    tags.railway === 'station'
  ) {
    return {
      id,
      name: rawName ? `${rawName} stop` : 'the transit stop',
      kind: 'transit_stop',
      lat,
      lng,
      ambience: 'transit stop',
      distanceMeters,
      isDestinationCandidate: true,
      isResidential: false,
    };
  }

  // Footways and paths
  if (
    tags.highway &&
    ['footway', 'path', 'cycleway', 'bridleway', 'steps'].includes(tags.highway)
  ) {
    return {
      id,
      name: rawName || `the ${tags.highway}`,
      kind: tags.highway,
      lat,
      lng,
      ambience: 'footpath',
      distanceMeters,
      isDestinationCandidate: Boolean(rawName),
      isResidential: false,
    };
  }

  // Streets: used for stretches and ambience, NEVER as a carriageway destination pin
  if (tags.highway) {
    const isBusy = ['primary', 'secondary', 'tertiary'].includes(tags.highway);
    const isResidential = ['residential', 'living_street'].includes(tags.highway);
    const ambience: AmbienceLabel = isBusy
      ? 'busy road'
      : isResidential
        ? 'quiet houses'
        : 'empty lane';

    return {
      id,
      name: rawName || (isResidential ? 'a quiet lane' : 'a public street'),
      kind: 'street',
      lat,
      lng,
      ambience,
      distanceMeters,
      isDestinationCandidate: false,
      isResidential,
    };
  }

  return null;
}

export function buildPlacesFromElements(
  elements: OverpassElement[],
  originLat: number,
  originLng: number,
  cached: boolean
): PlacesResponse {
  const anchors: PublicAnchor[] = [];
  const seenNames = new Set<string>();

  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number' || !el.tags) {
      continue;
    }
    const dist = Math.round(haversineMeters(originLat, originLng, lat, lng));
    const anchor = classifyAnchor(
      el.tags,
      lat,
      lng,
      `${el.type}/${el.id}`,
      dist
    );
    if (!anchor) continue;

    const dedupeKey = `${anchor.kind}:${anchor.name.toLowerCase()}`;
    if (seenNames.has(dedupeKey) && anchor.kind === 'street') continue;
    seenNames.add(dedupeKey);
    anchors.push(anchor);
  }

  anchors.sort((a, b) => (a.distanceMeters ?? 9999) - (b.distanceMeters ?? 9999));

  const immediateAnchors = anchors.filter((a) => (a.distanceMeters ?? 9999) <= 130);
  const nearestPublicSpot = immediateAnchors.find((a) => a.kind !== 'street');
  const nearestStreet = immediateAnchors.find((a) => a.kind === 'street') ?? anchors.find((a) => a.kind === 'street');

  const hasResidentialNearby = immediateAnchors.some((a) => a.isResidential);
  const hasBusyRoadNearby = immediateAnchors.some((a) => a.ambience === 'busy road');

  let stopPlace = 'a public corner';
  let stopAmbience: AmbienceLabel = 'empty lane';

  if (nearestPublicSpot) {
    stopPlace = nearestStreet && nearestPublicSpot.name.startsWith('the ')
      ? `${nearestPublicSpot.name} by ${nearestStreet.name}`
      : nearestPublicSpot.name;
    stopAmbience = nearestPublicSpot.ambience;
  } else if (nearestStreet) {
    stopPlace = `a public corner along ${nearestStreet.name}`;
    stopAmbience = nearestStreet.ambience;
  } else if (hasBusyRoadNearby) {
    stopAmbience = 'busy road';
  } else if (hasResidentialNearby) {
    stopAmbience = 'quiet houses';
  }

  const stretches = Array.from(
    new Set(
      anchors
        .filter((a) => a.kind === 'street' || a.kind === 'footway' || a.kind === 'path')
        .filter((a) => (a.distanceMeters ?? 9999) <= 220)
        .map((a) => a.name)
    )
  ).slice(0, 4);

  const passedFeatures = Array.from(
    new Set(
      anchors
        .filter((a) => a.kind !== 'street')
        .filter((a) => (a.distanceMeters ?? 9999) <= 180)
        .map((a) => a.name)
    )
  ).slice(0, 4);

  const destinationCandidates = anchors
    .filter(
      (a) =>
        a.isDestinationCandidate &&
        !a.isResidential &&
        (a.distanceMeters ?? 0) >= 160 &&
        (a.distanceMeters ?? 9999) <= 780
    )
    .slice(0, 12);

  // If nothing in the 160m-780m ring, widen to any safe non-residential public anchor >= 80m
  const fallbackCandidates =
    destinationCandidates.length > 0
      ? destinationCandidates
      : anchors
          .filter(
            (a) =>
              a.isDestinationCandidate &&
              !a.isResidential &&
              (a.distanceMeters ?? 0) >= 80
          )
          .slice(0, 8);

  const nearbyContext = anchors
    .filter((a) => a.kind !== 'street' && (a.distanceMeters ?? 9999) <= 450)
    .slice(0, 10);

  return {
    stopPlace,
    stopAmbience,
    isResidential: hasResidentialNearby || stopAmbience === 'quiet houses',
    stretches,
    passedFeatures,
    destinationCandidates: fallbackCandidates,
    nearbyContext,
    cached,
    attribution: OSM_ATTRIBUTION,
  };
}

export const DEFAULT_OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// Server-side Overpass timeout, sent inside the query.
const QUERY_TIMEOUT_S = 7;
// Client-side abort per mirror.
const PER_ENDPOINT_TIMEOUT_MS = 8000;
// Hard ceiling across all mirrors so a stop never waits forever.
const TOTAL_LOOKUP_BUDGET_MS = 16000;

/** Comma-separated list from config, or the built-in mirror list when unset. */
export function parseOverpassEndpoints(config?: string): string[] {
  const list = (config ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : DEFAULT_OVERPASS_ENDPOINTS;
}

export async function lookupPlaces(
  lat: number,
  lng: number,
  radius: number,
  overpassConfig?: string
): Promise<PlacesResponse> {
  const endpoints = parseOverpassEndpoints(overpassConfig);
  const clampedRadius = Math.max(120, Math.min(800, Math.round(radius)));
  const key = cacheKey(lat, lng, clampedRadius);
  const now = Date.now();

  const cached = placesCache.get(key);
  if (cached && cached.expiresAt > now) {
    return { ...cached.data, cached: true };
  }

  const query = `
[out:json][timeout:${QUERY_TIMEOUT_S}];
(
  nwr(around:${clampedRadius},${lat},${lng})["leisure"~"^(park|garden|common|nature_reserve|playground)$"];
  nwr(around:${clampedRadius},${lat},${lng})["amenity"~"^(marketplace|fountain|library|townhall|community_centre|bench|shelter|drinking_water|place_of_worship)$"];
  nwr(around:${clampedRadius},${lat},${lng})["tourism"~"^(viewpoint|artwork|information)$"];
  nwr(around:${clampedRadius},${lat},${lng})["historic"~"^(monument|memorial|wayside_cross|ruins)$"];
  nwr(around:${clampedRadius},${lat},${lng})["highway"~"^(bus_stop|pedestrian|footway|path|cycleway|steps|residential|living_street|tertiary|secondary|primary|unclassified)$"];
  nwr(around:${clampedRadius},${lat},${lng})["bridge"="yes"];
  nwr(around:${clampedRadius},${lat},${lng})["place"="square"];
);
out center 120;
`.trim();

  const deadline = Date.now() + TOTAL_LOOKUP_BUDGET_MS;
  const failures: string[] = [];

  for (const endpoint of endpoints) {
    const remaining = deadline - Date.now();
    if (remaining < 1000) break;

    try {
      const elements = await queryOverpass(
        endpoint,
        query,
        Math.min(PER_ENDPOINT_TIMEOUT_MS, remaining)
      );
      const result = buildPlacesFromElements(elements, lat, lng, false);

      if (placesCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = placesCache.keys().next().value;
        if (oldestKey) placesCache.delete(oldestKey);
      }
      placesCache.set(key, { expiresAt: now + CACHE_TTL_MS, data: result });
      return result;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      failures.push(`${endpoint} -> ${reason}`);
    }
  }

  throw new Error(
    `All Overpass endpoints failed: ${failures.join('; ') || 'time budget exhausted before any mirror was tried'}`
  );
}

async function queryOverpass(
  endpoint: string,
  query: string,
  timeoutMs: number
): Promise<OverpassElement[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'VellumDriftPrototype/0.1 (personal walking fiction prototype)',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    // Overpass can answer 200 with an HTML error page (e.g. broken database, timeout)
    // instead of JSON. Surface its message rather than a JSON parse error.
    const text = await response.text();
    let payload: { elements?: OverpassElement[]; remark?: string };
    try {
      payload = JSON.parse(text) as typeof payload;
    } catch {
      const errorLine = /Error\s*:\s*([^\n<]+)/i.exec(text)?.[1]?.trim();
      throw new Error(
        `non-JSON response${errorLine ? `: ${errorLine.slice(0, 160)}` : ''}`
      );
    }
    if (payload.remark && /runtime error/i.test(payload.remark)) {
      throw new Error(`runtime error: ${payload.remark}`);
    }
    return payload.elements ?? [];
  } finally {
    clearTimeout(timeout);
  }
}
