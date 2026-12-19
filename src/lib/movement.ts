import type { Coordinates } from '../../shared/types';
import { haversineMeters } from './geo';

export const MIN_WALK_DISTANCE_METERS = 60;
export const MIN_WALK_TIME_MS = 45_000;
export const SAME_LOCATION_RADIUS_METERS = 40;
export const MAX_SAME_LOCATION_RADIUS_METERS = 60;
export const LOOP_DISTANCE_MULTIPLIER = 1.5;

export type MovementRejectionReason = 'same_spot' | 'too_close' | 'too_soon';

export interface MovementCheckInput {
  anchorPosition: Coordinates;
  anchorTimestamp: number;
  currentPosition: Coordinates;
  now: number;
  trailDistanceMeters: number;
}

export interface MovementCheckResult {
  hasMoved: boolean;
  displacementMeters: number;
  elapsedMs: number;
  trailDistanceMeters: number;
  reason?: MovementRejectionReason;
}

export function evaluateMovement(input: MovementCheckInput): MovementCheckResult {
  const displacementMeters = Math.round(
    haversineMeters(
      input.anchorPosition.lat,
      input.anchorPosition.lng,
      input.currentPosition.lat,
      input.currentPosition.lng
    )
  );
  const elapsedMs = Math.max(0, input.now - input.anchorTimestamp);
  const trailDistanceMeters = Math.max(0, Math.round(input.trailDistanceMeters));

  const accuracy = input.currentPosition.accuracy ?? 20;
  const sameLocationRadius = Math.min(
    MAX_SAME_LOCATION_RADIUS_METERS,
    Math.max(SAME_LOCATION_RADIUS_METERS, Math.round(accuracy + 15))
  );

  const walkedLoop =
    trailDistanceMeters >= MIN_WALK_DISTANCE_METERS * LOOP_DISTANCE_MULTIPLIER;

  if (displacementMeters <= sameLocationRadius && !walkedLoop) {
    return {
      hasMoved: false,
      displacementMeters,
      elapsedMs,
      trailDistanceMeters,
      reason: 'same_spot',
    };
  }

  if (
    displacementMeters < MIN_WALK_DISTANCE_METERS &&
    trailDistanceMeters < MIN_WALK_DISTANCE_METERS
  ) {
    return {
      hasMoved: false,
      displacementMeters,
      elapsedMs,
      trailDistanceMeters,
      reason: 'too_close',
    };
  }

  if (elapsedMs < MIN_WALK_TIME_MS) {
    return {
      hasMoved: false,
      displacementMeters,
      elapsedMs,
      trailDistanceMeters,
      reason: 'too_soon',
    };
  }

  return {
    hasMoved: true,
    displacementMeters,
    elapsedMs,
    trailDistanceMeters,
  };
}

export function formatMovementNotice(
  result: MovementCheckResult,
  hasPreviousStop: boolean
): string {
  const origin = hasPreviousStop ? 'your previous stop' : 'your starting spot';

  if (result.reason === 'same_spot') {
    return `You are still at ${origin}. Walk on a little further before opening a page here.`;
  }

  if (result.reason === 'too_close') {
    const remaining = Math.max(
      10,
      MIN_WALK_DISTANCE_METERS - Math.max(result.displacementMeters, result.trailDistanceMeters)
    );
    return `You have not walked far enough from ${origin} yet (about ${remaining}m more to go). Keep walking, then press Stop here.`;
  }

  const remainingSeconds = Math.max(
    1,
    Math.ceil((MIN_WALK_TIME_MS - result.elapsedMs) / 1000)
  );
  return `Give the walk a moment longer (about ${remainingSeconds}s) before opening the next page.`;
}
