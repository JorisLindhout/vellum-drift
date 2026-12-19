import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPlacesFromElements,
  DEFAULT_OVERPASS_ENDPOINTS,
  isPrivateOrUnsafeElement,
  lookupPlaces,
  parseOverpassEndpoints,
} from '../worker/places';
import { generateStoryScene, StoryGenerationError } from '../worker/story';
import { isAtDestination } from '../src/lib/geo';
import {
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
    expect(prompt).toContain('Canal Walk; Willow Lane');
    expect(prompt).toContain('stone footbridge');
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

describe('Overpass mirror failover', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const okBody = JSON.stringify({
    elements: [
      {
        type: 'node',
        id: 9001,
        lat: 52.3581,
        lon: 4.8688,
        tags: { leisure: 'park', name: 'Test Park' },
      },
    ],
  });

  it('parses a comma-separated config and falls back to built-in mirrors when unset', () => {
    expect(parseOverpassEndpoints('https://a.test/api, https://b.test/api ,')).toEqual([
      'https://a.test/api',
      'https://b.test/api',
    ]);
    expect(parseOverpassEndpoints(undefined)).toEqual(DEFAULT_OVERPASS_ENDPOINTS);
    expect(parseOverpassEndpoints('   ')).toEqual(DEFAULT_OVERPASS_ENDPOINTS);
  });

  it('moves to the next mirror when the first returns 502', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
      .mockResolvedValueOnce(new Response(okBody, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await lookupPlaces(
      52.11001,
      4.11001,
      450,
      'https://first.test/api,https://second.test/api'
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('https://first.test/api');
    expect(fetchMock.mock.calls[1][0]).toBe('https://second.test/api');
    expect(result.attribution).toContain('OpenStreetMap');
  });

  it('treats a 200 with an Overpass runtime error remark as a failure', async () => {
    const timedOut = JSON.stringify({
      elements: [],
      remark: 'runtime error: Query timed out in "query" at line 1',
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(timedOut, { status: 200 }))
      .mockResolvedValueOnce(new Response(okBody, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await lookupPlaces(52.12002, 4.12002, 450, 'https://first.test/api,https://second.test/api');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports every failed mirror when all of them fail', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('busy', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      lookupPlaces(52.13003, 4.13003, 450, 'https://first.test/api,https://second.test/api')
    ).rejects.toThrow(
      'All Overpass endpoints failed: https://first.test/api -> HTTP 503; https://second.test/api -> HTTP 503'
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
