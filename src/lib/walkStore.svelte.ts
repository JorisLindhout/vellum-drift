import type {
  AmbienceLabel,
  Coordinates,
  PlacesResponse,
  PublicAnchor,
  QuestDestination,
  QuestSeed,
  StopRecord,
  TrailSummary,
  WalkMode,
} from '../../shared/types';
import {
  checkCapabilities,
  type CapabilityIssue,
} from './capabilities';
import {
  GeoFixError,
  getFreshLocationFix,
  haversineMeters,
  isAtDestination,
} from './geo';
import { evaluateMovement, formatMovementNotice } from './movement';
import { devSim, isDevSimActive } from './devSim.svelte';
import {
  ClientApiError,
  fetchPlaces,
  fetchQuestSeedText,
  fetchStoryScene,
} from './apiClient';
import {
  buildOpeningPrompt,
  buildSeedPrompt,
  buildStoryPrompt,
  chooseNextBeat,
  createDestinationFromAnchor,
  parseQuestSeed,
} from './storyPrompt';
import {
  browserStorage,
  loadVariety,
  pickUnused,
  rememberSeed,
} from './variety';
import { WakeLockController, type WakeLockStatus } from './wakelock';

export type AppScreen =
  | 'checking'
  | 'capability'
  | 'start'
  | 'walking'
  | 'directions'
  | 'story'
  | 'record';

interface PersistedWalkState {
  screen: Exclude<AppScreen, 'checking' | 'capability'>;
  mode: WalkMode | null;
  seed: QuestSeed | null;
  destination: QuestDestination | null;
  stops: StopRecord[];
  currentStopIndex: number | null;
  trail: TrailSummary;
  lastKnownPosition: Coordinates | null;
  lastAnchorPosition: Coordinates | null;
  lastAnchorTimestamp: number | null;
  nearbyContext: PublicAnchor[];
  questEnded: boolean;
}

const STORAGE_KEY = 'vellum-drift:walk-state:v1';

function createEmptyTrail(): TrailSummary {
  return {
    stretches: [],
    ambienceNotes: [],
    passedFeatures: [],
    distanceMeters: 0,
    hasUnrecordedGap: false,
    sampleCount: 0,
  };
}

function mergeUnique(existing: string[], incoming: string[], limit: number): string[] {
  const set = new Set(existing);
  for (const item of incoming) {
    if (item && !set.has(item)) set.add(item);
  }
  return Array.from(set).slice(-limit);
}

function mergeAmbience(
  existing: AmbienceLabel[],
  incoming: AmbienceLabel,
  limit: number
): AmbienceLabel[] {
  if (existing[existing.length - 1] === incoming) return existing;
  return [...existing, incoming].slice(-limit);
}

const SEED_ATTEMPTS = 2;

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// Asks the model for a new story premise, steering away from recently used names and objects.
// Throws rather than falling back to a canned premise, matching the rule for story pages.
async function requestQuestSeed(mode: WalkMode): Promise<QuestSeed> {
  const storage = browserStorage();
  const prompt = buildSeedPrompt(loadVariety(storage).seeds);

  for (let attempt = 0; attempt < SEED_ATTEMPTS; attempt++) {
    const response = await fetchQuestSeedText({ prompt });
    const seed = parseQuestSeed(response.text, mode, makeId());
    if (seed) {
      rememberSeed(storage, seed);
      return seed;
    }
    console.warn(`[seed] Attempt ${attempt + 1} returned unreadable seed:`, response.text);
  }

  throw new ClientApiError(
    'SEED_UNREADABLE',
    'The story premise came back unreadable. Try starting the walk again.',
    502
  );
}

// Destination reasons draw from a no-repeat pool, so the same reason does not come back soon.
function pickDestinationReason(poolKey: string, options: string[]): string {
  return pickUnused(browserStorage(), `reason:${poolKey}`, options);
}

export class WalkStore {
  screen = $state<AppScreen>('checking');
  capabilityIssue = $state<CapabilityIssue | null>(null);
  mode = $state<WalkMode | null>(null);
  seed = $state<QuestSeed | null>(null);
  destination = $state<QuestDestination | null>(null);
  stops = $state<StopRecord[]>([]);
  currentStopIndex = $state<number | null>(null);
  trail = $state<TrailSummary>(createEmptyTrail());
  lastKnownPosition = $state<Coordinates | null>(null);
  lastAnchorPosition = $state<Coordinates | null>(null);
  lastAnchorTimestamp = $state<number | null>(null);
  nearbyContext = $state<PublicAnchor[]>([]);
  questEnded = $state(false);
  pendingAbandonConfirm = $state(false);

  busy = $state(false);
  busyMessage = $state('');
  errorMessage = $state<string | null>(null);
  noticeMessage = $state<string | null>(null);
  wakeLockStatus = $state<WakeLockStatus>('idle');
  isOffline = $state(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  private watchId: number | null = null;
  private devSimUnsubscribe: (() => void) | null = null;
  private lastTrailEnrichPos: Coordinates | null = null;
  private autoTriggeredDestinationId: string | null = null;
  private wakeLock = new WakeLockController((status) => {
    this.wakeLockStatus = status;
    if (status === 'refused') {
      this.noticeMessage =
        'Your phone refused to keep the screen awake. Tap the screen occasionally while walking so location stays active.';
    }
  });
  private listenersAttached = false;

  currentStop = $derived(
    this.currentStopIndex !== null ? (this.stops[this.currentStopIndex] ?? null) : null
  );

  hasRealWalkedStops = $derived(
    this.stops.some((s) => s.outcome !== 'quest_opening')
  );

  async init(): Promise<void> {
    this.attachBrowserListeners();
    const report = await checkCapabilities();
    if (!report.supported && report.issue) {
      this.capabilityIssue = report.issue;
      this.screen = 'capability';
      return;
    }

    this.capabilityIssue = null;
    this.restoreFromStorage();

    if (this.screen === 'checking' || this.screen === 'capability') {
      this.screen = 'start';
    } else if (this.screen === 'walking' || this.screen === 'directions') {
      // Resuming after a page refresh during an active walk
      this.trail = { ...this.trail, hasUnrecordedGap: true };
      this.noticeMessage =
        'Your walk was restored after reloading. Taking a fresh location fix now.';
      this.startWatchingLocation();
      void this.wakeLock.request();
      this.persist();
    }
  }

  async recheckCapabilities(): Promise<void> {
    this.screen = 'checking';
    this.errorMessage = null;
    await this.init();
  }

  private attachBrowserListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = true;

    window.addEventListener('online', () => {
      this.isOffline = false;
    });
    window.addEventListener('offline', () => {
      this.isOffline = true;
    });

    document.addEventListener('visibilitychange', () => {
      const activeWalk =
        this.screen === 'walking' || this.screen === 'directions';
      if (!activeWalk) return;

      if (document.visibilityState === 'hidden') {
        this.stopWatchingLocation();
        this.trail = { ...this.trail, hasUnrecordedGap: true };
        this.persist();
      } else {
        this.noticeMessage =
          'Location paused while the page was hidden. Taking a fresh fix to continue.';
        this.startWatchingLocation();
        void this.wakeLock.request();
        void this.refreshPositionQuietly();
      }
    });
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    if (this.screen === 'checking' || this.screen === 'capability') return;

    const keepLocation =
      this.screen === 'walking' ||
      this.screen === 'directions' ||
      this.screen === 'story';

    const state: PersistedWalkState = {
      screen: this.screen,
      mode: this.mode,
      seed: this.seed,
      destination: keepLocation ? this.destination : null,
      stops: this.stops,
      currentStopIndex: this.currentStopIndex,
      trail: this.trail,
      lastKnownPosition: keepLocation ? this.lastKnownPosition : null,
      lastAnchorPosition: keepLocation ? this.lastAnchorPosition : null,
      lastAnchorTimestamp: keepLocation ? this.lastAnchorTimestamp : null,
      nearbyContext: keepLocation ? this.nearbyContext : [],
      questEnded: this.questEnded,
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  private restoreFromStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as PersistedWalkState;
      if (!saved || !saved.screen) return;

      this.screen = saved.screen;
      this.mode = saved.mode ?? null;
      this.seed = saved.seed ?? null;
      this.destination = saved.destination ?? null;
      this.stops = Array.isArray(saved.stops) ? saved.stops : [];
      this.currentStopIndex =
        typeof saved.currentStopIndex === 'number'
          ? saved.currentStopIndex
          : null;
      this.trail = saved.trail
        ? { ...saved.trail, distanceMeters: saved.trail.distanceMeters ?? 0 }
        : createEmptyTrail();
      this.lastKnownPosition = saved.lastKnownPosition ?? null;
      this.lastAnchorPosition = saved.lastAnchorPosition ?? null;
      this.lastAnchorTimestamp =
        typeof saved.lastAnchorTimestamp === 'number'
          ? saved.lastAnchorTimestamp
          : null;
      this.nearbyContext = Array.isArray(saved.nearbyContext)
        ? saved.nearbyContext
        : [];
      this.questEnded = Boolean(saved.questEnded);
      this.pendingAbandonConfirm = false;
    } catch {
      // Ignore corrupt saved state
    }
  }

  private clearStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  private handlePositionUpdate(coords: Coordinates): void {
    let addedDistance = 0;
    if (this.lastKnownPosition && (coords.accuracy ?? 999) <= 60) {
      const step = haversineMeters(
        this.lastKnownPosition.lat,
        this.lastKnownPosition.lng,
        coords.lat,
        coords.lng
      );
      // Ignore tiny GPS jitter (< 8m) and implausible single-tick jumps (> 250m)
      if (step >= 8 && step <= 250) {
        addedDistance = step;
      }
    }

    this.lastKnownPosition = coords;
    this.trail = {
      ...this.trail,
      distanceMeters: Math.round((this.trail.distanceMeters ?? 0) + addedDistance),
      sampleCount: this.trail.sampleCount + 1,
    };
    void this.maybeEnrichTrail(coords);
    this.persist();

    if (
      this.mode === 'quest' &&
      this.destination &&
      !this.busy &&
      !this.questEnded &&
      (this.screen === 'walking' || this.screen === 'directions')
    ) {
      const check = isAtDestination(coords, this.destination);
      if (check.arrived && this.autoTriggeredDestinationId !== this.destination.id) {
        this.autoTriggeredDestinationId = this.destination.id;
        void this.stopHere({ autoDetected: true });
      }
    }
  }

  private startWatchingLocation(): void {
    if (isDevSimActive()) {
      if (this.devSimUnsubscribe) return;
      this.devSimUnsubscribe = devSim.subscribe((coords) => {
        this.handlePositionUpdate(coords);
      });
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !('geolocation' in navigator) ||
      this.watchId !== null
    ) {
      return;
    }

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords: Coordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          timestamp: pos.timestamp,
        };
        this.handlePositionUpdate(coords);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          this.stopWatchingLocation();
          this.capabilityIssue = 'permission_denied';
          this.screen = 'capability';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          this.noticeMessage =
            'GPS signal dipped briefly. Keep walking in the open and press Stop here when ready.';
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );
  }

  private stopWatchingLocation(): void {
    if (this.devSimUnsubscribe) {
      this.devSimUnsubscribe();
      this.devSimUnsubscribe = null;
    }
    if (
      this.watchId !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  private async refreshPositionQuietly(): Promise<void> {
    try {
      const fix = await getFreshLocationFix({
        timeoutMs: 10000,
        maxAcceptableAccuracyMeters: 200,
      });
      this.lastKnownPosition = fix;
      this.persist();
    } catch {
      // Handled when player presses Stop here
    }
  }

  private async maybeEnrichTrail(coords: Coordinates): Promise<void> {
    if (this.isOffline) return;
    if ((coords.accuracy ?? 999) > 90) return;

    if (
      this.lastTrailEnrichPos &&
      haversineMeters(
        this.lastTrailEnrichPos.lat,
        this.lastTrailEnrichPos.lng,
        coords.lat,
        coords.lng
      ) < 60
    ) {
      return;
    }

    this.lastTrailEnrichPos = coords;
    try {
      const places = await fetchPlaces(coords.lat, coords.lng, 180);
      this.trail = {
        ...this.trail,
        stretches: mergeUnique(this.trail.stretches, places.stretches, 8),
        ambienceNotes: mergeAmbience(
          this.trail.ambienceNotes,
          places.stopAmbience,
          6
        ),
        passedFeatures: mergeUnique(
          this.trail.passedFeatures,
          places.passedFeatures,
          8
        ),
      };
      this.nearbyContext = places.nearbyContext;
      this.persist();
    } catch {
      // Silent during walking; Stop here will perform a fresh lookup with visible error handling
    }
  }

  async startWalk(mode: WalkMode): Promise<void> {
    this.errorMessage = null;
    this.noticeMessage = null;
    this.busy = true;
    this.busyMessage =
      mode === 'quest'
        ? 'Finding your location and choosing a nearby public destination…'
        : 'Finding your starting location…';

    try {
      const fix = await getFreshLocationFix();
      this.busyMessage = 'Inventing this walk’s story thread…';
      const seed = await requestQuestSeed(mode);
      let destination: QuestDestination | null = null;
      let nearbyContext: PublicAnchor[] = [];
      let initialStops: StopRecord[] = [];

      if (mode === 'quest') {
        const places = await fetchPlaces(fix.lat, fix.lng, 650);
        nearbyContext = places.nearbyContext;
        if (places.destinationCandidates.length === 0) {
          throw new ClientApiError(
            'NO_PUBLIC_DESTINATION',
            'No reachable public landmark was found nearby for a quest. Start a Drift walk instead or try again from another block.',
            404
          );
        }
        const chosen =
          places.destinationCandidates[
            Math.floor(Math.random() * Math.min(5, places.destinationCandidates.length))
          ];
        destination = createDestinationFromAnchor(chosen, pickDestinationReason);

        this.busyMessage = 'Unsealing the opening page…';
        const openingPrompt = buildOpeningPrompt({
          seed,
          startPlace: places.stopPlace,
          startAmbience: places.stopAmbience,
          isResidential: places.isResidential,
          destination,
        });
        const story = await fetchStoryScene({
          prompt: openingPrompt,
          beat: 'opening',
          mode: 'quest',
          maxTokens: 360,
        });
        initialStops = [
          {
            id: `${Date.now().toString(36)}-1`,
            index: 1,
            timestamp: Date.now(),
            place: places.stopPlace,
            ambience: places.stopAmbience,
            beat: 'opening',
            outcome: 'quest_opening',
            scene: story.scene,
            wasPartialTrail: false,
          },
        ];
      }

      this.mode = mode;
      this.seed = seed;
      this.destination = destination;
      this.autoTriggeredDestinationId = null;
      this.stops = initialStops;
      this.currentStopIndex = initialStops.length > 0 ? 0 : null;
      this.questEnded = false;
      this.pendingAbandonConfirm = false;
      this.lastKnownPosition = fix;
      this.lastAnchorPosition = fix;
      this.lastAnchorTimestamp = Date.now();
      this.lastTrailEnrichPos = fix;
      this.nearbyContext = nearbyContext;
      this.trail = createEmptyTrail();

      if (initialStops.length > 0) {
        this.screen = 'story';
      } else {
        this.screen = 'walking';
        this.startWatchingLocation();
        await this.wakeLock.request();
      }
      this.persist();
    } catch (err) {
      if (err instanceof GeoFixError) {
        if (err.code === 'PERMISSION_DENIED') {
          this.capabilityIssue = 'permission_denied';
          this.screen = 'capability';
          return;
        }
        if (err.code === 'POSITION_UNAVAILABLE') {
          this.capabilityIssue = 'location_unavailable';
          this.screen = 'capability';
          return;
        }
        this.errorMessage = err.message;
      } else if (err instanceof ClientApiError) {
        this.errorMessage = err.message;
      } else {
        this.errorMessage =
          'Could not start the walk right now. Check your location and connection, then try again.';
      }
    } finally {
      this.busy = false;
      this.busyMessage = '';
    }
  }

  openDirections(): void {
    this.errorMessage = null;
    this.pendingAbandonConfirm = false;
    this.screen = 'directions';
    this.persist();
  }

  closeDirections(): void {
    this.errorMessage = null;
    this.pendingAbandonConfirm = false;
    this.screen = 'walking';
    this.persist();
  }

  async stopHere(options?: { autoDetected?: boolean }): Promise<void> {
    if (!this.mode || !this.seed || this.busy) return;

    this.errorMessage = null;
    this.noticeMessage = null;
    this.pendingAbandonConfirm = false;
    this.busy = true;
    this.busyMessage = options?.autoDetected
      ? 'Destination reached — taking a fresh location fix…'
      : 'Taking a fresh location fix…';

    try {
      const fix = await getFreshLocationFix();
      this.lastKnownPosition = fix;

      if (
        !options?.autoDetected &&
        this.lastAnchorPosition &&
        this.lastAnchorTimestamp !== null
      ) {
        const movement = evaluateMovement({
          anchorPosition: this.lastAnchorPosition,
          anchorTimestamp: this.lastAnchorTimestamp,
          currentPosition: fix,
          now: Date.now(),
          trailDistanceMeters: this.trail.distanceMeters,
        });
        if (!movement.hasMoved) {
          this.noticeMessage = formatMovementNotice(
            movement,
            this.hasRealWalkedStops
          );
          this.persist();
          return;
        }
      }

      this.busyMessage = 'Reading the public ground around you…';
      const places: PlacesResponse = await fetchPlaces(fix.lat, fix.lng, 450);
      this.nearbyContext = places.nearbyContext;

      const combinedTrail: TrailSummary = {
        ...this.trail,
        stretches: mergeUnique(this.trail.stretches, places.stretches, 8),
        ambienceNotes: mergeAmbience(
          this.trail.ambienceNotes,
          places.stopAmbience,
          6
        ),
        passedFeatures: mergeUnique(
          this.trail.passedFeatures,
          places.passedFeatures,
          8
        ),
      };

      let outcome: 'arrived_at_destination' | 'off_route_drift' | 'drift' =
        'drift';
      if (this.mode === 'quest' && this.destination) {
        const check = isAtDestination(fix, this.destination);
        outcome = check.arrived ? 'arrived_at_destination' : 'off_route_drift';
      }

      const beat = chooseNextBeat(this.mode, this.stops, this.seed, outcome);

      // Pick next destination if this was a quest arrival and the quest continues
      let nextDestination: QuestDestination | null = this.destination;
      if (
        this.mode === 'quest' &&
        outcome === 'arrived_at_destination' &&
        beat !== 'ending'
      ) {
        const nextCandidates = places.destinationCandidates.filter(
          (c) => c.id !== this.destination?.id
        );
        if (nextCandidates.length > 0) {
          const picked =
            nextCandidates[
              Math.floor(Math.random() * Math.min(4, nextCandidates.length))
            ];
          nextDestination = createDestinationFromAnchor(picked, pickDestinationReason);
        }
      }

      const prompt = buildStoryPrompt({
        mode: this.mode,
        seed: this.seed,
        stops: this.stops,
        trail: combinedTrail,
        stopPlace: places.stopPlace,
        stopAmbience: places.stopAmbience,
        isResidential: places.isResidential,
        beat,
        outcome,
        destination: this.destination,
        nextDestinationHint:
          beat !== 'ending' && nextDestination ? nextDestination.name : null,
      });

      this.busyMessage = 'Unsealing the next page…';
      const story = await fetchStoryScene({
        prompt,
        beat,
        mode: this.mode,
        maxTokens: beat === 'ending' ? 620 : 480,
      });

      const record: StopRecord = {
        id: `${Date.now().toString(36)}-${this.stops.length + 1}`,
        index: this.stops.length + 1,
        timestamp: Date.now(),
        place: places.stopPlace,
        ambience: places.stopAmbience,
        beat,
        outcome,
        scene: story.scene,
        wasPartialTrail: combinedTrail.hasUnrecordedGap,
      };

      this.stops = [...this.stops, record];
      this.currentStopIndex = this.stops.length - 1;
      this.questEnded = beat === 'ending';
      this.destination = this.questEnded ? null : nextDestination;
      // Reset trail and update anchor for the next stretch after this stop
      this.trail = createEmptyTrail();
      this.lastAnchorPosition = fix;
      this.lastAnchorTimestamp = Date.now();
      this.lastTrailEnrichPos = fix;
      this.screen = 'story';

      if (this.questEnded) {
        this.stopWatchingLocation();
        await this.wakeLock.release();
      }
      this.persist();
    } catch (err) {
      if (options?.autoDetected) {
        this.autoTriggeredDestinationId = null;
      }
      if (err instanceof GeoFixError) {
        if (err.code === 'PERMISSION_DENIED') {
          this.stopWatchingLocation();
          await this.wakeLock.release();
          this.capabilityIssue = 'permission_denied';
          this.screen = 'capability';
          return;
        }
        this.errorMessage = err.message;
      } else if (err instanceof ClientApiError) {
        this.errorMessage = err.message;
      } else {
        this.errorMessage =
          'This page could not be opened right now. Stay where you are and try Stop here again.';
      }
    } finally {
      this.busy = false;
      this.busyMessage = '';
    }
  }

  returnToWalking(): void {
    if (this.questEnded) {
      this.endWalk();
      return;
    }
    this.errorMessage = null;
    this.pendingAbandonConfirm = false;
    this.screen = 'walking';
    this.startWatchingLocation();
    void this.wakeLock.request();
    this.persist();
  }

  private async finishWalkToRecord(): Promise<void> {
    this.stopWatchingLocation();
    await this.wakeLock.release();
    // Clear live location coordinates once the walk ends
    this.lastKnownPosition = null;
    this.lastAnchorPosition = null;
    this.lastAnchorTimestamp = null;
    this.destination = null;
    this.autoTriggeredDestinationId = null;
    this.nearbyContext = [];
    this.trail = createEmptyTrail();
    this.pendingAbandonConfirm = false;
    this.errorMessage = null;
    this.noticeMessage = null;
    this.screen = 'record';
    this.persist();
  }

  private hasMovedSinceAnchor(): boolean {
    if (
      !this.lastAnchorPosition ||
      this.lastAnchorTimestamp === null ||
      !this.lastKnownPosition
    ) {
      return false;
    }
    return evaluateMovement({
      anchorPosition: this.lastAnchorPosition,
      anchorTimestamp: this.lastAnchorTimestamp,
      currentPosition: this.lastKnownPosition,
      now: Date.now(),
      trailDistanceMeters: this.trail.distanceMeters,
    }).hasMoved;
  }

  async endWalk(): Promise<void> {
    if (this.busy) return;

    // If the story already has an ending page, go straight to the walk record.
    if (this.questEnded || !this.mode || !this.seed) {
      await this.finishWalkToRecord();
      return;
    }

    const movedSinceAnchor = this.hasMovedSinceAnchor();
    const hasActuallyWalked = this.hasRealWalkedStops || movedSinceAnchor;

    if (!hasActuallyWalked) {
      this.pendingAbandonConfirm = true;
      return;
    }

    this.pendingAbandonConfirm = false;
    this.errorMessage = null;
    this.noticeMessage = null;
    this.busy = true;
    this.busyMessage = 'Unsealing the final page…';

    try {
      const lastStop = this.stops[this.stops.length - 1];
      let stopPlace = lastStop?.place ?? 'the public street';
      let stopAmbience = lastStop?.ambience ?? 'footpath';
      let isResidential = stopAmbience === 'quiet houses';
      let trailForEnding = this.trail;

      if (movedSinceAnchor && this.lastKnownPosition && !this.isOffline) {
        try {
          const places = await fetchPlaces(
            this.lastKnownPosition.lat,
            this.lastKnownPosition.lng,
            450
          );
          stopPlace = places.stopPlace;
          stopAmbience = places.stopAmbience;
          isResidential = places.isResidential;
          trailForEnding = {
            ...this.trail,
            stretches: mergeUnique(this.trail.stretches, places.stretches, 8),
            ambienceNotes: mergeAmbience(
              this.trail.ambienceNotes,
              places.stopAmbience,
              6
            ),
            passedFeatures: mergeUnique(
              this.trail.passedFeatures,
              places.passedFeatures,
              8
            ),
          };
        } catch {
          // Fall back to last stop's place if lookup fails while ending
        }
      }

      const prompt = buildStoryPrompt({
        mode: this.mode,
        seed: this.seed,
        stops: this.stops,
        trail: trailForEnding,
        stopPlace,
        stopAmbience,
        isResidential,
        beat: 'ending',
        outcome: 'walk_ended',
        destination: this.destination,
        nextDestinationHint: null,
      });

      const story = await fetchStoryScene({
        prompt,
        beat: 'ending',
        mode: this.mode,
        maxTokens: 620,
      });

      const record: StopRecord = {
        id: `${Date.now().toString(36)}-${this.stops.length + 1}`,
        index: this.stops.length + 1,
        timestamp: Date.now(),
        place: stopPlace,
        ambience: stopAmbience,
        beat: 'ending',
        outcome: 'walk_ended',
        scene: story.scene,
        wasPartialTrail: this.trail.hasUnrecordedGap,
      };

      this.stops = [...this.stops, record];
      this.currentStopIndex = this.stops.length - 1;
      this.questEnded = true;
      this.destination = null;
      this.autoTriggeredDestinationId = null;
      this.trail = createEmptyTrail();
      this.screen = 'story';

      this.stopWatchingLocation();
      await this.wakeLock.release();
      this.persist();
    } catch (err) {
      if (err instanceof ClientApiError) {
        this.errorMessage = err.message;
      } else {
        this.errorMessage =
          'The closing page could not be written right now. Try ending the walk again, or skip straight to the walk record.';
      }
    } finally {
      this.busy = false;
      this.busyMessage = '';
    }
  }

  confirmAbandonWalk(): void {
    this.startNewWalk();
  }

  cancelAbandonWalk(): void {
    this.pendingAbandonConfirm = false;
  }

  async forceEndWalk(): Promise<void> {
    await this.finishWalkToRecord();
  }

  startNewWalk(): void {
    this.stopWatchingLocation();
    void this.wakeLock.release();
    this.mode = null;
    this.seed = null;
    this.destination = null;
    this.autoTriggeredDestinationId = null;
    this.stops = [];
    this.currentStopIndex = null;
    this.trail = createEmptyTrail();
    this.lastKnownPosition = null;
    this.lastAnchorPosition = null;
    this.lastAnchorTimestamp = null;
    this.nearbyContext = [];
    this.questEnded = false;
    this.pendingAbandonConfirm = false;
    this.errorMessage = null;
    this.noticeMessage = null;
    this.screen = 'start';
    this.clearStorage();
  }

  dismissError(): void {
    this.errorMessage = null;
  }

  dismissNotice(): void {
    this.noticeMessage = null;
  }
}

export const walkStore = new WalkStore();
