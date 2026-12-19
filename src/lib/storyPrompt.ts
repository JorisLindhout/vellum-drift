import type {
  AmbienceLabel,
  BeatType,
  PublicAnchor,
  QuestDestination,
  QuestSeed,
  StopOutcome,
  StopRecord,
  TrailSummary,
  WalkMode,
} from '../../shared/types';
import type { SeedHistory } from './variety';

const DESTINATION_REASONS: Record<string, string[]> = {
  park: [
    'A boundary-stone under the trees is said to answer the carried token.',
    'The courier promised to leave a sign near the park’s open paths.',
    'Someone left a folded note under a bench by the water, and the ink is still wet.',
    'The oldest tree at the park’s edge has a mark cut at knee height, fresh this week.',
  ],
  bridge: [
    'Toll-wards always cling to crossings; something was tucked beneath the rail.',
    'A reading taken here last month came out wrong in a way that matters.',
    'Two lamplighters agreed to meet at the middle of this span and never did.',
  ],
  square: [
    'Word travels fastest across open flagstones, and a messenger was seen waiting there.',
    'The paving here is marked with a ring of worn stones, all facing the same way.',
    'A crowd gathers at noon, and someone in it has been asking about a lost errand.',
  ],
  transit_stop: [
    'Wayfarers drop more than tickets at a public stop; a mark was left there.',
    'A lantern-runner set a dead-drop beside the shelter before moving on.',
    'The timetable board has a page of handwriting that no one has been able to explain.',
  ],
  default: [
    'The ledger points to this public ground as the next anchor of the ward.',
    'A rumor in the margin marks this public corner as the place to listen next.',
    'The street sweeper has been stopping here every evening, and never says why.',
    'A chalk arrow on the kerb points here, redrawn each morning.',
  ],
};

// Picks one reason from a named pool. The app passes a no-repeat picker; the default is random.
export type ReasonPicker = (poolKey: string, options: string[]) => string;

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

const SEED_FIELD_LIMITS = {
  title: 100,
  patronOrVoice: 160,
  keyObject: 200,
  premise: 400,
} as const;

function listForPrompt(items: string[]): string {
  return items.length > 0 ? items.map((item) => `- ${item}`).join('\n') : '- none yet';
}

export function buildSeedPrompt(history: SeedHistory): string {
  return [
    'Invent the premise for one new low-fantasy story that a reader follows along real public streets.',
    '',
    'Return one JSON object with exactly these string fields:',
    '- "title": a short, evocative title of 2 to 6 words.',
    '- "patron": an invented named character, a comma, and a short role, for example "Name, a short role".',
    '- "keyObject": one object the protagonist carries, as a noun phrase starting with "a" or "an", with one concrete physical detail.',
    '- "premise": one sentence describing the mystery or errand that sends the protagonist out.',
    '',
    'Rules:',
    '- Do not reuse any title, name, object, or premise listed below.',
    '- Avoid stock fantasy names such as Elara, Kael, Lyra, Thorne, Mira, Silas, or Aria.',
    '- Stay grounded in low fantasy: no kingdoms, dragons, prophecies, or chosen ones.',
    '- Output only the JSON object.',
    '',
    'Recently used titles:',
    listForPrompt(history.title),
    '',
    'Recently used patrons:',
    listForPrompt(history.patronOrVoice),
    '',
    'Recently used key objects:',
    listForPrompt(history.keyObject),
    '',
    'Recently used premises:',
    listForPrompt(history.premise),
  ].join('\n');
}

function cleanSeedField(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length > maxLength) return null;
  return cleaned;
}

// Model output may wrap the JSON in extra text or fences, so take the outermost object.
function extractJsonObject(text: string): string | null {
  const stripped = text.replace(/```(?:json)?/gi, '').trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  return stripped.slice(start, end + 1).replace(/,\s*}/g, '}');
}

// Returns null when the model output is not a usable seed; the caller may retry.
export function parseQuestSeed(text: string, mode: WalkMode, id: string): QuestSeed | null {
  const json = extractJsonObject(text);
  if (!json) return null;

  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const fields = data as Record<string, unknown>;

  const title = cleanSeedField(fields.title, SEED_FIELD_LIMITS.title);
  const patronOrVoice = cleanSeedField(
    fields.patron ?? fields.patronOrVoice ?? fields.patron_or_voice,
    SEED_FIELD_LIMITS.patronOrVoice
  );
  const keyObject = cleanSeedField(
    fields.keyObject ?? fields.key_object ?? fields.object,
    SEED_FIELD_LIMITS.keyObject
  );
  const premise = cleanSeedField(
    fields.premise ?? fields.summary,
    SEED_FIELD_LIMITS.premise
  );
  if (!title || !patronOrVoice || !keyObject || !premise) return null;

  return {
    id,
    title,
    premise,
    patronOrVoice,
    keyObject,
    namedElements: [patronOrVoice.split(',')[0].trim(), keyObject.split(' that ')[0].trim()],
    targetStops: mode === 'quest' ? 3 : 0,
  };
}

export function createDestinationFromAnchor(
  anchor: PublicAnchor,
  pickReason: ReasonPicker = (_poolKey, options) => pickRandom(options)
): QuestDestination {
  const poolKey = DESTINATION_REASONS[anchor.kind] ? anchor.kind : 'default';
  return {
    id: anchor.id,
    name: anchor.name,
    kind: anchor.kind,
    ambience: anchor.ambience,
    lat: anchor.lat,
    lng: anchor.lng,
    fictionalReason: pickReason(poolKey, DESTINATION_REASONS[poolKey]),
  };
}

const NON_ENDING_BEATS: BeatType[] = [
  'discovery',
  'bargain',
  'false lead',
  'empty place',
  'complication',
];

export function chooseNextBeat(
  mode: WalkMode,
  stopsSoFar: StopRecord[],
  seed: QuestSeed,
  outcome: StopOutcome
): BeatType {
  const walkStops = stopsSoFar.filter((s) => s.beat !== 'opening');
  const nextIndex = walkStops.length + 1;

  if (
    mode === 'quest' &&
    outcome === 'arrived_at_destination' &&
    nextIndex >= seed.targetStops
  ) {
    return 'ending';
  }

  const lastBeat = walkStops[walkStops.length - 1]?.beat;
  const pool = NON_ENDING_BEATS.filter((b) => b !== lastBeat);

  if (nextIndex === 1) {
    return Math.random() < 0.65 ? 'discovery' : 'complication';
  }

  return pickRandom(pool);
}

export function buildQuestSummary(seed: QuestSeed, stops: StopRecord[]): string {
  const header = `Title: ${seed.title}. Patron/thread: ${seed.patronOrVoice}. Object carried: ${seed.keyObject}. Premise: ${seed.premise}`;

  if (stops.length === 0) {
    return `${header} No stops have been opened yet.`;
  }

  const recentStops = stops.slice(-4).map((s) => {
    const snippet = s.scene.replace(/\s+/g, ' ').slice(0, 140).trim();
    return `Stop ${s.index} (${s.place}, ${s.ambience}, beat: ${s.beat}): ${snippet}…`;
  });

  return `${header}\nRecent stops:\n${recentStops.join('\n')}`;
}

function getWordTargetForBeat(beat: BeatType): string {
  if (beat === 'opening') return 'about 150 to 200 words';
  if (beat === 'ending') return 'about 300 to 350 words';
  if (beat === 'empty place') return 'about 180 to 220 words';
  return 'about 250 words';
}

export interface BuildOpeningPromptInput {
  seed: QuestSeed;
  startPlace: string;
  startAmbience: AmbienceLabel;
  isResidential: boolean;
  destination: QuestDestination;
}

export function buildOpeningPrompt(input: BuildOpeningPromptInput): string {
  const residentialLine = input.isResidential
    ? '- The surroundings are residential: do not name any private home, house number, or front door, and do not describe any house as enterable.'
    : '- If the surroundings are residential, do not name any private home or send any character to a private door.';

  return [
    `Write a short opening third-person fantasy story page of ${getWordTargetForBeat('opening')} in a consistent literary voice.`,
    '',
    'Quest seed:',
    `- Title: ${input.seed.title}`,
    `- Patron / voice: ${input.seed.patronOrVoice}`,
    `- Key object carried: ${input.seed.keyObject}`,
    `- Premise: ${input.seed.premise}`,
    '',
    'Starting public ground:',
    `- Public point: ${input.startPlace}`,
    `- Ambience: ${input.startAmbience}`,
    residentialLine,
    '',
    'First marked destination:',
    `- Place: ${input.destination.name} (${input.destination.fictionalReason})`,
    '',
    'Instructions:',
    '- Set the atmospheric low-fantasy tone immediately.',
    '- Introduce the story’s fictional protagonist by name (third-person limited; never say "the player", "you", or "I").',
    '- Establish the carried object, the patron or thread, and clearly explain what the mission is.',
    `- End by sending the protagonist out toward ${input.destination.name}.`,
    'Return only the scene text.',
  ].join('\n');
}

export interface BuildPromptInput {
  mode: WalkMode;
  seed: QuestSeed;
  stops: StopRecord[];
  trail: TrailSummary;
  stopPlace: string;
  stopAmbience: AmbienceLabel;
  isResidential: boolean;
  beat: BeatType;
  outcome: StopOutcome;
  destination: QuestDestination | null;
  nextDestinationHint?: string | null;
}

export function buildStoryPrompt(input: BuildPromptInput): string {
  const questSummary = buildQuestSummary(input.seed, input.stops);
  const lastScene =
    input.stops.length > 0
      ? input.stops[input.stops.length - 1].scene
      : 'None yet. This is the opening page of the walk.';

  const stretchesText =
    input.trail.stretches.length > 0
      ? input.trail.stretches.join(' -> ')
      : 'a short unrecorded stretch';
  const ambienceNotes =
    input.trail.ambienceNotes.length > 0
      ? input.trail.ambienceNotes.join(' -> ')
      : input.stopAmbience;
  const passedText =
    input.trail.passedFeatures.length > 0
      ? input.trail.passedFeatures.join('; ')
      : 'none recorded';
  const distanceLine =
    input.trail.distanceMeters >= 30
      ? `- Distance walked on this leg: about ${input.trail.distanceMeters} meters`
      : '- Distance walked on this leg: a short stroll';

  const routeInstruction =
    'Make the actual walked journey part of the story: open the scene by narrating the protagonist’s walk along the recorded stretches, shifts in ambience, and passed landmarks before arriving at this stop.';

  const partialWalkNote = input.trail.hasUnrecordedGap
    ? 'Part of the walk was not recorded while the screen was hidden; use only the stretches listed above and do not invent unobserved streets.'
    : 'If part of the walk was not recorded, use only the stretches listed above.';

  const residentialLine = input.isResidential
    ? '- The surroundings are residential: do not name any private home, house number, or front door, and do not describe any house as enterable. If the scene needs a tavern, shrine, or shop, place that fiction at the public stop itself.'
    : '- If the surroundings are residential, do not name any private home or send any character to a private door.';

  const beatInstruction = `Beat for this stop: ${input.beat}. Write strictly in third-person narrative prose following the story's protagonist (never say "the player", "you", or "I"). Include one concrete sensory image, carry forward existing names or objects, and keep the voice consistent with atmospheric low fantasy.`;

  const wordTarget = getWordTargetForBeat(input.beat);

  if (input.mode === 'drift') {
    const driftClosingLine =
      input.beat === 'ending'
        ? 'This is the closing scene of the story. Bring the protagonist’s wandering to a quiet, satisfying third-person fantasy ending that resolves the carried thread.'
        : 'End with one next lead, or leave the next stretch open for the journey to continue.';

    const driftContextLine =
      input.outcome === 'walk_ended'
        ? 'This is the final page of a drift walk. The protagonist has come to a halt to close the journey here.'
        : 'This is a drift. The protagonist wandered with no fixed destination and paused here.';

    return [
      `Write one third-person fantasy story scene of ${wordTarget} in a consistent literary voice.`,
      '',
      'Story so far:',
      questSummary,
      '',
      'Last scene:',
      lastScene,
      '',
      driftContextLine,
      '',
      'The actual route walked before this pause:',
      distanceLine,
      `- Stretches walked in order: ${stretchesText}`,
      `- Ambience along the way: ${ambienceNotes}`,
      `- Public landmarks passed: ${passedText}`,
      routeInstruction,
      '',
      'This scene’s location:',
      `- Public point: ${input.stopPlace}`,
      `- Ambience: ${input.stopAmbience}`,
      residentialLine,
      '',
      beatInstruction,
      partialWalkNote,
      '',
      driftClosingLine,
      'Return only the scene text.',
    ].join('\n');
  }

  // Quest stop (arrived at marked destination, off-route drift, or walk ended early)
  const destinationLine =
    input.outcome === 'arrived_at_destination'
      ? `This is a quest scene. The protagonist has reached the marked public destination: ${input.destination?.name ?? input.stopPlace} (${input.destination?.fictionalReason ?? 'the marked place'}).`
      : input.outcome === 'walk_ended'
        ? `This is the final page of the quest. The protagonist’s walk ends here at ${input.stopPlace}, bringing the mission to a close before any further errands.`
        : `This is a quest journey, but the protagonist paused elsewhere before reaching the marked place (${input.destination?.name ?? 'the marked place'}). Treat this scene as an off-route turn at their current public spot, then keep the story moving.`;

  const endingLine =
    input.beat === 'ending'
      ? 'This is the closing scene of the story. Resolve the thread cleanly with a satisfying third-person fantasy ending.'
      : input.nextDestinationHint
        ? `End with one clear narrative thread drawing the protagonist onward toward ${input.nextDestinationHint}.`
        : 'End with one next lead that draws the protagonist onward.';

  return [
    `Write one third-person fantasy story scene of ${wordTarget} in a consistent literary voice.`,
    '',
    'Story so far:',
    questSummary,
    '',
    'Last scene:',
    lastScene,
    '',
    destinationLine,
    '',
    'The actual route walked before this pause:',
    distanceLine,
    `- Stretches walked in order: ${stretchesText}`,
    `- Ambience along the way: ${ambienceNotes}`,
    `- Public landmarks passed: ${passedText}`,
    routeInstruction,
    '',
    'This scene’s location:',
    `- Public point: ${input.stopPlace}`,
    `- Ambience: ${input.stopAmbience}`,
    residentialLine,
    '',
    beatInstruction,
    partialWalkNote,
    '',
    endingLine,
    'Return only the scene text.',
  ].join('\n');
}
