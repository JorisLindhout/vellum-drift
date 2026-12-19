import type { Coordinates, QuestDestination } from '../../shared/types';
import { devSim, isDevSimActive } from './devSim.svelte';

export type GeoErrorCode =
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'POOR_ACCURACY';

export class GeoFixError extends Error {
  readonly code: GeoErrorCode;

  constructor(code: GeoErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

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

/**
 * Checks whether the player has reached a quest destination while respecting
 * the phone's reported GPS accuracy radius.
 */
export function isAtDestination(
  player: Coordinates,
  destination: QuestDestination
): { arrived: boolean; distanceMeters: number; thresholdMeters: number } {
  const distanceMeters = Math.round(
    haversineMeters(player.lat, player.lng, destination.lat, destination.lng)
  );
  const accuracy = player.accuracy ?? 25;
  const thresholdMeters = Math.max(35, Math.min(Math.round(accuracy + 20), 90));
  return {
    arrived: distanceMeters <= thresholdMeters,
    distanceMeters,
    thresholdMeters,
  };
}

export function getFreshLocationFix(options?: {
  timeoutMs?: number;
  maxAcceptableAccuracyMeters?: number;
}): Promise<Coordinates> {
  if (isDevSimActive()) {
    return Promise.resolve(devSim.getCurrentCoordinates());
  }

  const timeoutMs = options?.timeoutMs ?? 12000;
  const maxAccuracy = options?.maxAcceptableAccuracyMeters ?? 150;

  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(
        new GeoFixError(
          'POSITION_UNAVAILABLE',
          'Location is not supported by this browser. Open Vellum Drift on a phone browser with GPS.'
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const accuracy = Math.round(position.coords.accuracy);
        if (accuracy > maxAccuracy) {
          reject(
            new GeoFixError(
              'POOR_ACCURACY',
              `Your GPS signal is too wide right now (about ${accuracy}m). Step into clearer sky and try again.`
            )
          );
          return;
        }
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy,
          timestamp: position.timestamp,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new GeoFixError(
              'PERMISSION_DENIED',
              'Location permission was denied. Enable location access in your browser settings and try again.'
            )
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(
            new GeoFixError(
              'POSITION_UNAVAILABLE',
              'Your phone could not determine your location. Check that Location Services are on and try again.'
            )
          );
        } else {
          reject(
            new GeoFixError(
              'TIMEOUT',
              'Getting a fresh GPS fix timed out. Stand still for a moment and try again.'
            )
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    );
  });
}
