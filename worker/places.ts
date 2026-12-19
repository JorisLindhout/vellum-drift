import type { AmbienceLabel, PlacesResponse, PublicAnchor } from '../shared/types';

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

interface PlaceElement {
  type: 'node' | 'way' | 'relation';
  id: number | string;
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
  // ~110m grid rounding (3 decimals) to share nearby lookups without over-querying Geoapify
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
  elements: PlaceElement[],
  originLat: number,
  originLng: number,
  cached: boolean
): PlacesResponse {
  const anchors: PublicAnchor[] = [];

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
    anchors.push(anchor);
  }

  anchors.sort((a, b) => (a.distanceMeters ?? 9999) - (b.distanceMeters ?? 9999));

  // Keep only the nearest copy of each name. Dense footpaths and parks otherwise repeat
  // the same place many times (one per segment or entrance).
  const seenNames = new Set<string>();
  const uniqueAnchors = anchors.filter((anchor) => {
    const key = `${anchor.kind === 'street' ? 'street' : 'place'}:${anchor.name.toLowerCase()}`;
    if (seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });
  anchors.length = 0;
  anchors.push(...uniqueAnchors);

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
    attribution: `${OSM_ATTRIBUTION}. ${GEOAPIFY_ATTRIBUTION}`,
  };
}

export const GEOAPIFY_PLACES_URL = 'https://api.geoapify.com/v2/places';
export const GEOAPIFY_ATTRIBUTION = 'Powered by Geoapify';

// Geoapify category keys we request. Each one maps onto a tag the classifier already reads.
// Buildings are deliberately not requested, so private homes never reach the classifier.
// Places and streets are requested separately: footpaths and benches are dense enough
// to crowd roads out of a single capped response.
const PLACE_CATEGORIES = [
  'leisure.park',
  'leisure.playground',
  'natural.water',
  'man_made.bridge',
  'tourism.attraction.viewpoint',
  'tourism.attraction.artwork',
  'tourism.attraction.fountain',
  'tourism.information',
  'tourism.sights.memorial',
  'tourism.sights.city_hall',
  'amenity.bench',
  'amenity.drinking_water',
  'commercial.marketplace',
  'education.library',
  'religion.place_of_worship',
  'activity.community_center',
  'service.social_facility.shelter',
  'public_transport.bus',
  'public_transport.platform',
  'public_transport.tram',
  'public_transport.train',
];

const FOOTPATH_CATEGORIES = [
  'highway.footway',
  'highway.path',
  'highway.cycleway',
  'highway.pedestrian',
  'highway.steps',
];

const ROAD_CATEGORIES = [
  'highway.residential',
  'highway.living_street',
  'highway.primary',
  'highway.secondary',
  'highway.tertiary',
];

const PLACE_LIMIT = 80;
const FOOTPATH_LIMIT = 60;
const ROAD_LIMIT = 40;
const LOOKUP_TIMEOUT_MS = 8000;

interface GeoapifyFeature {
  geometry?: { type?: string; coordinates?: [number, number] };
  properties?: {
    place_id?: string;
    name?: string;
    lat?: number;
    lon?: number;
    categories?: string[];
  };
}

/** Maps one Geoapify category key onto the OSM-style tags the classifier reads. */
export function tagsFromGeoapifyCategory(category: string): Record<string, string> | null {
  const [top, second, third, fourth] = category.split('.');

  switch (top) {
    case 'leisure':
      if (second === 'park') {
        if (third === 'garden' || third === 'nature_reserve') return { leisure: third };
        return { leisure: 'park' };
      }
      if (second === 'playground') return { leisure: 'playground' };
      return null;
    case 'natural':
      return second === 'water' ? { natural: 'water' } : null;
    case 'waterway':
      return { waterway: 'yes' };
    case 'man_made':
      return second === 'bridge' ? { man_made: 'bridge' } : null;
    case 'tourism':
      if (second === 'attraction') {
        if (third === 'viewpoint') return { tourism: 'viewpoint' };
        if (third === 'artwork') return { tourism: 'artwork' };
        if (third === 'fountain') return { amenity: 'fountain' };
        return null;
      }
      if (second === 'information') return { tourism: 'information' };
      if (second === 'sights') {
        if (third === 'city_hall') return { amenity: 'townhall' };
        if (third === 'memorial') {
          if (fourth === 'monument') return { historic: 'monument' };
          if (fourth === 'wayside_cross') return { historic: 'wayside_cross' };
          return { historic: 'memorial' };
        }
      }
      return null;
    case 'amenity':
      if (second === 'bench') return { amenity: 'bench' };
      if (second === 'drinking_water') return { amenity: 'drinking_water' };
      return null;
    case 'commercial':
      return second === 'marketplace' ? { amenity: 'marketplace' } : null;
    case 'education':
      return second === 'library' ? { amenity: 'library' } : null;
    case 'religion':
      return second === 'place_of_worship' ? { amenity: 'place_of_worship' } : null;
    case 'activity':
      return second === 'community_center' ? { amenity: 'community_centre' } : null;
    case 'service':
      return second === 'social_facility' && third === 'shelter'
        ? { amenity: 'shelter' }
        : null;
    case 'public_transport':
      if (second === 'bus') return { highway: 'bus_stop' };
      if (second === 'platform') return { public_transport: 'platform' };
      if (second === 'tram') return { railway: 'tram_stop' };
      if (second === 'train') return { railway: 'station' };
      return null;
    case 'highway':
      if (!second) return null;
      // highway.primary.link -> primary_link, matching OSM tag values.
      return { highway: third === 'link' ? `${second}_link` : second };
    default:
      return null;
  }
}

/** Converts Geoapify GeoJSON features into classifier-ready elements. */
export function geoapifyFeaturesToElements(features: GeoapifyFeature[]): PlaceElement[] {
  const elements: PlaceElement[] = [];

  for (const feature of features) {
    const props = feature.properties;
    if (!props?.place_id) continue;

    const coords = feature.geometry?.coordinates;
    const lng = coords?.[0] ?? props.lon;
    const lat = coords?.[1] ?? props.lat;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;

    const tags: Record<string, string> = {};
    for (const category of props.categories ?? []) {
      const mapped = tagsFromGeoapifyCategory(category);
      if (!mapped) continue;
      for (const [key, value] of Object.entries(mapped)) {
        if (!(key in tags)) tags[key] = value;
      }
    }
    if (props.name) tags.name = props.name;

    elements.push({ type: 'node', id: props.place_id, lat, lon: lng, tags });
  }

  return elements;
}

export async function lookupPlaces(
  lat: number,
  lng: number,
  radius: number,
  apiKey: string,
  baseUrl: string = GEOAPIFY_PLACES_URL
): Promise<PlacesResponse> {
  const clampedRadius = Math.max(120, Math.min(800, Math.round(radius)));
  const key = cacheKey(lat, lng, clampedRadius);
  const now = Date.now();

  const cached = placesCache.get(key);
  if (cached && cached.expiresAt > now) {
    return { ...cached.data, cached: true };
  }

  const shared = {
    filter: `circle:${lng},${lat},${clampedRadius}`,
    bias: `proximity:${lng},${lat}`,
    lang: 'en',
    apiKey,
  };

  const [places, footpaths, roads] = await Promise.all([
    fetchGeoapifyFeatures(baseUrl, {
      ...shared,
      categories: PLACE_CATEGORIES.join(','),
      limit: PLACE_LIMIT,
    }),
    fetchGeoapifyFeatures(baseUrl, {
      ...shared,
      categories: FOOTPATH_CATEGORIES.join(','),
      limit: FOOTPATH_LIMIT,
    }),
    fetchGeoapifyFeatures(baseUrl, {
      ...shared,
      categories: ROAD_CATEGORIES.join(','),
      limit: ROAD_LIMIT,
    }),
  ]);

  const elements = geoapifyFeaturesToElements([...places, ...footpaths, ...roads]);
  const result = buildPlacesFromElements(elements, lat, lng, false);

  if (placesCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = placesCache.keys().next().value;
    if (oldestKey) placesCache.delete(oldestKey);
  }
  placesCache.set(key, { expiresAt: now + CACHE_TTL_MS, data: result });
  return result;
}

async function fetchGeoapifyFeatures(
  baseUrl: string,
  params: Record<string, string | number>
): Promise<GeoapifyFeature[]> {
  const url = new URL(baseUrl);
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, String(value));
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'VellumDriftPrototype/0.1 (personal walking fiction prototype)',
      },
      signal: controller.signal,
    });

    // Never include the URL in the error: it carries the API key.
    if (!response.ok) {
      throw new Error(`Geoapify HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { features?: GeoapifyFeature[] };
    return payload.features ?? [];
  } finally {
    clearTimeout(timeout);
  }
}
