export interface Coordinates {
  lat: number;
  lng: number;
  accuracy?: number;
  timestamp?: number;
}

export type AmbienceLabel =
  | 'quiet houses'
  | 'busy road'
  | 'park edge'
  | 'bridge'
  | 'market edge'
  | 'empty lane'
  | 'public square'
  | 'waterfront'
  | 'footpath'
  | 'transit stop'
  | 'civic corner';

export interface PublicAnchor {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  ambience: AmbienceLabel;
  distanceMeters?: number;
  isDestinationCandidate: boolean;
  isResidential: boolean;
}

export interface PlacesResponse {
  stopPlace: string;
  stopAmbience: AmbienceLabel;
  isResidential: boolean;
  stretches: string[];
  passedFeatures: string[];
  destinationCandidates: PublicAnchor[];
  nearbyContext: PublicAnchor[];
  cached: boolean;
  attribution: string;
}

export interface WalkingRoute {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteResponse {
  route: WalkingRoute | null;
  unavailable: boolean;
  attribution: string;
}

export type BeatType =
  | 'opening'
  | 'discovery'
  | 'bargain'
  | 'false lead'
  | 'empty place'
  | 'complication'
  | 'ending';

export type WalkMode = 'quest' | 'drift';

export type StopOutcome =
  | 'quest_opening'
  | 'arrived_at_destination'
  | 'off_route_drift'
  | 'drift'
  | 'walk_ended';

export interface StoryRequest {
  prompt: string;
  beat: BeatType;
  mode: WalkMode;
  maxTokens?: number;
}

export interface StoryResponse {
  scene: string;
  model: string;
}

export interface SeedRequest {
  prompt: string;
}

export interface SeedResponse {
  text: string;
  model: string;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
}

export interface TrailSummary {
  stretches: string[];
  ambienceNotes: AmbienceLabel[];
  passedFeatures: string[];
  distanceMeters: number;
  hasUnrecordedGap: boolean;
  sampleCount: number;
}

export interface StopRecord {
  id: string;
  index: number;
  timestamp: number;
  place: string;
  ambience: AmbienceLabel;
  beat: BeatType;
  outcome: StopOutcome;
  scene: string;
  wasPartialTrail: boolean;
}

export interface QuestDestination {
  id: string;
  name: string;
  kind: string;
  ambience: AmbienceLabel;
  lat: number;
  lng: number;
  fictionalReason: string;
}

export interface QuestSeed {
  id: string;
  title: string;
  premise: string;
  patronOrVoice: string;
  keyObject: string;
  namedElements: string[];
  targetStops: number;
}
