import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPlacesFromElements,
  geoapifyFeaturesToElements,
  isPrivateOrUnsafeElement,
  lookupPlaces,
  tagsFromGeoapifyCategory,
} from '../worker/places';
import { generateStoryScene, StoryGenerationError } from '../worker/story';
import { isAtDestination } from '../src/lib/geo';
import {
  buildOpeningPrompt,
  buildStoryPrompt,
  chooseNextBeat,
  createQuestSeed,
} from '../src/lib/storyPrompt';

describe('places classification and residential rule', () => {
  it('excludes private homes, house numbers, and private driveways', () => {
    expect(isPrivateOrUnsafeElement({ building: 'house', name: 'Oak House' })).toBe(true);
    expect(isPrivateOrUnsafeElement({ 'addr:housenumber': '42', name: '42 Elm' })).toBe(true);
    expect(isPrivateOrUnsafeElement({ access: 'private', leisure: 'garden' })).toBe(true);
    expect(isPrivateOrUnsafeElement({ highway: 'motorway', name: 'A1' })).toBe(true);
  });

  it('keeps public parks and bridges as destination candidates and flags residential lanes', () => {
    const res = buildPlacesFromElements(
      [
        {
          type: 'way',
          id: 1,
          center: { lat: 52.3701, lon: 4.8951 },
          tags: { highway: 'residential', name: 'Linden Lane' },
        },
        {
          type: 'node',
          id: 2,
          lat: 52.3702,
          lon: 4.8952,
          tags: { building: 'house', 'addr:housenumber': '12', name: 'Private Villa' },
        },
        {
          type: 'node',
          id: 3,
          lat: 52.373,
          lon: 4.8951,
          tags: { leisure: 'park', name: 'Alder Green' },
        },
      ],
      52.37,
      4.895,
      false
    );

    expect(res.isResidential).toBe(true);
    expect(res.stopAmbience).toBe('quiet houses');
    expect(res.destinationCandidates.map((c) => c.name)).toEqual(['Alder Green']);
    expect(res.destinationCandidates.some((c) => c.name === 'Private Villa')).toBe(false);
  });
});

describe('arrival radius respects GPS accuracy', () => {
  const dest = {
    id: 'node/1',
    name: 'Alder Green',
    kind: 'park',
    ambience: 'park edge' as const,
    lat: 52.3704,
    lng: 4.895,
    fictionalReason: 'A chalk mark waits by the path.',
  };

  it('treats a stop within accuracy + buffer as arrived', () => {
    const result = isAtDestination(
      { lat: 52.37, lng: 4.895, accuracy: 40 },
      dest
    );
    expect(result.arrived).toBe(true);
    expect(result.thresholdMeters).toBe(60);
  });

  it('treats a far stop as off-route drift', () => {
    const result = isAtDestination(
      { lat: 52.368, lng: 4.895, accuracy: 15 },
      dest
    );
    expect(result.arrived).toBe(false);
  });
});

describe('story prompt shape and beat selection', () => {
  it('builds a drift prompt with trail, ambience, and residential rule', () => {
    const seed = createQuestSeed('drift');
    const prompt = buildStoryPrompt({
      mode: 'drift',
      seed,
      stops: [],
      trail: {
        stretches: ['Canal Walk', 'Willow Lane'],
        ambienceNotes: ['waterfront', 'quiet houses'],
        passedFeatures: ['stone footbridge'],
        distanceMeters: 280,
        hasUnrecordedGap: true,
        sampleCount: 4,
      },
      stopPlace: 'a public corner along Willow Lane',
      stopAmbience: 'quiet houses',
      isResidential: true,
      beat: 'discovery',
      outcome: 'drift',
      destination: null,
    });

    expect(prompt).toContain('This is a drift.');
    expect(prompt).toContain('about 280 meters');
    expect(prompt).toContain('Canal Walk -> Willow Lane');
    expect(prompt).toContain('stone footbridge');
    expect(prompt).toContain('Make the actual walked journey part of the story');
    expect(prompt).toContain('do not name any private home');
    expect(prompt).toContain('Part of the walk was not recorded');
    expect(prompt).toContain('Return only the scene text.');
  });

  it('reaches ending beat on final quest arrival', () => {
    const seed = createQuestSeed('quest');
    seed.targetStops = 2;
    const beat = chooseNextBeat(
      'quest',
      [
        {
          id: '1',
          index: 1,
          timestamp: Date.now(),
          place: 'Old Bridge',
          ambience: 'bridge',
          beat: 'discovery',
          outcome: 'arrived_at_destination',
          scene: 'A brass coin glints beside the parapet.',
          wasPartialTrail: false,
        },
      ],
      seed,
      'arrived_at_destination'
    );
    expect(beat).toBe('ending');
  });

  it('builds an opening quest prompt introducing the character and mission', () => {
    const seed = createQuestSeed('quest');
    const prompt = buildOpeningPrompt({
      seed,
      startPlace: 'Market Square',
      startAmbience: 'public square',
      isResidential: false,
      destination: {
        id: 'node/1',
        name: 'Alder Green',
        kind: 'park',
        ambience: 'park edge',
        lat: 52.37,
        lng: 4.895,
        fictionalReason: 'A chalk mark waits by the path.',
      },
    });

    expect(prompt).toContain('short opening third-person fantasy story page');
    expect(prompt).toContain(seed.title);
    expect(prompt).toContain('Alder Green');
    expect(prompt).toContain('explain what the mission is');
  });

  it('does not count the opening page toward targetStops in chooseNextBeat', () => {
    const seed = createQuestSeed('quest');
    seed.targetStops = 2;
    const beat = chooseNextBeat(
      'quest',
      [
        {
          id: '0',
          index: 1,
          timestamp: Date.now(),
          place: 'Market Square',
          ambience: 'public square',
          beat: 'opening',
          outcome: 'quest_opening',
          scene: 'The courier sets out.',
          wasPartialTrail: false,
        },
      ],
      seed,
      'arrived_at_destination'
    );
    expect(beat).not.toBe('ending');
  });

  it('builds a closing prompt when ending a drift walk', () => {
    const seed = createQuestSeed('drift');
    const prompt = buildStoryPrompt({
      mode: 'drift',
      seed,
      stops: [],
      trail: {
        stretches: [],
        ambienceNotes: [],
        passedFeatures: [],
        distanceMeters: 0,
        hasUnrecordedGap: false,
        sampleCount: 1,
      },
      stopPlace: 'Canal Walk',
      stopAmbience: 'waterfront',
      isResidential: false,
      beat: 'ending',
      outcome: 'walk_ended',
      destination: null,
    });

    expect(prompt).toContain('final page of a drift walk');
    expect(prompt).toContain('closing scene of the story');
  });
});

describe('story generation fails cleanly without canned fallback', () => {
  it('throws STORY_MODEL_UNAVAILABLE when no AI binding or credentials are configured', async () => {
    await expect(
      generateStoryScene(
        {
          prompt: 'Write one scene of about 250 words in a consistent fantasy voice.',
          beat: 'discovery',
          mode: 'drift',
        },
        {}
      )
    ).rejects.toMatchObject({
      code: 'STORY_MODEL_UNAVAILABLE',
      status: 503,
    } satisfies Partial<StoryGenerationError>);
  });
});

describe('Geoapify place lookup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const feature = (placeId: string, lon: number, lat: number, categories: string[], name?: string) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: { place_id: placeId, name, categories },
  });

  // Serves a fresh Response per call, choosing features by which request it is.
  const serveByRequest = (placeFeatures: unknown[], streetFeatures: unknown[] = []) =>
    vi.fn(async (input: RequestInfo | URL) => {
      const categories = new URL(String(input)).searchParams.get('categories') ?? '';
      const features = categories.includes('highway.') ? streetFeatures : placeFeatures;
      return new Response(JSON.stringify({ type: 'FeatureCollection', features }), { status: 200 });
    });

  it('maps Geoapify categories onto the tags the classifier reads', () => {
    expect(tagsFromGeoapifyCategory('leisure.park.garden')).toEqual({ leisure: 'garden' });
    expect(tagsFromGeoapifyCategory('highway.primary.link')).toEqual({ highway: 'primary_link' });
    expect(tagsFromGeoapifyCategory('tourism.sights.memorial.monument')).toEqual({ historic: 'monument' });
    expect(tagsFromGeoapifyCategory('public_transport.bus')).toEqual({ highway: 'bus_stop' });
    expect(tagsFromGeoapifyCategory('building.residential')).toBeNull();
  });

  it('drops features without an id or coordinates and keeps the first matching tag per key', () => {
    const elements = geoapifyFeaturesToElements([
      feature('a1', 4.87, 52.36, ['leisure.park', 'leisure.park.garden'], 'Garden Park'),
      { type: 'Feature', geometry: { type: 'Point' }, properties: { place_id: 'a2' } } as never,
      { type: 'Feature', geometry: { type: 'Point', coordinates: [4.9, 52.4] } } as never,
    ]);
    expect(elements).toHaveLength(1);
    expect(elements[0].tags).toEqual({ leisure: 'park', name: 'Garden Park' });
  });

  it('makes one places request and one streets request, both with the key and radius filter', async () => {
    const fetchMock = serveByRequest(
      [feature('p1', 4.8691, 52.3581, ['leisure.park'], 'Test Park')],
      [feature('f1', 4.8695, 52.3583, ['highway.footway'], 'Path by the lake')]
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await lookupPlaces(52.35800, 4.86900, 450, 'test-key', 'https://geo.test/v2/places');

    const urls = fetchMock.mock.calls.map((call) => new URL(String(call[0])));
    expect(urls).toHaveLength(3);
    for (const url of urls) {
      expect(url.origin + url.pathname).toBe('https://geo.test/v2/places');
      expect(url.searchParams.get('apiKey')).toBe('test-key');
      expect(url.searchParams.get('filter')).toBe('circle:4.869,52.358,450');
    }
    const categoriesOf = (u: URL) => u.searchParams.get('categories') ?? '';
    const placesUrl = urls.find((u) => !categoriesOf(u).includes('highway.'))!;
    const footpathUrl = urls.find((u) => categoriesOf(u).includes('highway.footway'))!;
    expect(categoriesOf(placesUrl)).not.toContain('building');
    expect(categoriesOf(footpathUrl)).not.toContain('highway.residential');
    expect(urls.some((u) => categoriesOf(u).includes('highway.residential'))).toBe(true);

    expect(result.passedFeatures).toContain('Test Park');
    expect(result.attribution).toContain('OpenStreetMap');
    expect(result.attribution).toContain('Powered by Geoapify');
  });

  it('keeps only the nearest copy of a repeated place name', async () => {
    vi.stubGlobal(
      'fetch',
      serveByRequest([
        feature('v1', 4.86905, 52.35805, ['leisure.park'], 'Vondelpark'),
        feature('v2', 4.8720, 52.3600, ['leisure.park'], 'Vondelpark'),
        feature('v3', 4.8740, 52.3610, ['leisure.park'], 'Vondelpark'),
      ])
    );

    const result = await lookupPlaces(52.35805, 4.86905, 650, 'test-key', 'https://geo.test/v2/places');
    const vondel = result.nearbyContext.filter((a) => a.name === 'Vondelpark');
    expect(vondel).toHaveLength(1);
    expect(vondel[0].distanceMeters).toBeLessThan(50);
  });

  it('keeps residential lanes as atmosphere, never as destinations', async () => {
    vi.stubGlobal(
      'fetch',
      serveByRequest([], [feature('r2', 4.87010, 52.36010, ['highway.residential'], 'Linden Lane')])
    );

    const result = await lookupPlaces(52.36000, 4.87000, 450, 'test-key', 'https://geo.test/v2/places');
    expect(result.stretches).toContain('Linden Lane');
    expect(result.destinationCandidates.some((a) => a.name === 'Linden Lane')).toBe(false);
    expect(result.isResidential).toBe(true);
  });

  it('reports the HTTP status without leaking the API key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"bad key"}', { status: 401 })));

    const err = await lookupPlaces(52.13003, 4.13003, 450, 'secret-key', 'https://geo.test/v2/places').catch(
      (e: unknown) => e
    );
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe('Geoapify HTTP 401');
    expect((err as Error).message).not.toContain('secret-key');
  });
});
