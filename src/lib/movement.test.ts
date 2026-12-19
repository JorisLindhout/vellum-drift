import { describe, expect, it } from 'vitest';
import {
  MIN_WALK_DISTANCE_METERS,
  MIN_WALK_TIME_MS,
  evaluateMovement,
  formatMovementNotice,
} from './movement';

const START = { lat: 52.35799, lng: 4.86865, accuracy: 12 };

function offsetNorth(meters: number) {
  return {
    lat: START.lat + meters / 111_320,
    lng: START.lng,
    accuracy: 12,
  };
}

describe('evaluateMovement', () => {
  it('rejects when stationary at the exact same spot', () => {
    const res = evaluateMovement({
      anchorPosition: START,
      anchorTimestamp: 1000,
      currentPosition: START,
      now: 1000 + MIN_WALK_TIME_MS + 10_000,
      trailDistanceMeters: 0,
    });
    expect(res.hasMoved).toBe(false);
    expect(res.reason).toBe('same_spot');
    expect(formatMovementNotice(res, false)).toContain('starting spot');
    expect(formatMovementNotice(res, true)).toContain('previous stop');
  });

  it('rejects when within same-location radius due to GPS drift', () => {
    const res = evaluateMovement({
      anchorPosition: START,
      anchorTimestamp: 1000,
      currentPosition: offsetNorth(25),
      now: 1000 + MIN_WALK_TIME_MS + 5_000,
      trailDistanceMeters: 25,
    });
    expect(res.hasMoved).toBe(false);
    expect(res.reason).toBe('same_spot');
  });

  it('rejects when outside same-spot radius but below minimum distance', () => {
    const res = evaluateMovement({
      anchorPosition: START,
      anchorTimestamp: 1000,
      currentPosition: offsetNorth(50),
      now: 1000 + MIN_WALK_TIME_MS + 5_000,
      trailDistanceMeters: 50,
    });
    expect(res.hasMoved).toBe(false);
    expect(res.reason).toBe('too_close');
  });

  it('rejects when distance is enough but elapsed time is too short', () => {
    const res = evaluateMovement({
      anchorPosition: START,
      anchorTimestamp: 1000,
      currentPosition: offsetNorth(MIN_WALK_DISTANCE_METERS + 30),
      now: 1000 + 10_000,
      trailDistanceMeters: MIN_WALK_DISTANCE_METERS + 30,
    });
    expect(res.hasMoved).toBe(false);
    expect(res.reason).toBe('too_soon');
  });

  it('accepts when both distance and time thresholds are met', () => {
    const res = evaluateMovement({
      anchorPosition: START,
      anchorTimestamp: 1000,
      currentPosition: offsetNorth(MIN_WALK_DISTANCE_METERS + 15),
      now: 1000 + MIN_WALK_TIME_MS,
      trailDistanceMeters: MIN_WALK_DISTANCE_METERS + 15,
    });
    expect(res.hasMoved).toBe(true);
    expect(res.reason).toBeUndefined();
  });

  it('accepts a real loop walk where trail distance is high even if ending near start', () => {
    const res = evaluateMovement({
      anchorPosition: START,
      anchorTimestamp: 1000,
      currentPosition: offsetNorth(15),
      now: 1000 + MIN_WALK_TIME_MS * 2,
      trailDistanceMeters: 120,
    });
    expect(res.hasMoved).toBe(true);
  });
});
