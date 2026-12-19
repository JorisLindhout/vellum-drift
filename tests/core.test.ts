import { describe, expect, it } from 'vitest';
import {
  buildPlacesFromElements,
  isPrivateOrUnsafeElement,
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
