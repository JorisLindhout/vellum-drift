import type { Coordinates } from '../../shared/types';

const STORAGE_KEY = 'vellum-drift:dev-sim:v1';

export interface DevSimPreset {
  label: string;
  lat: number;
  lng: number;
}

export const DEV_SIM_PRESETS: DevSimPreset[] = [
  { label: 'Amsterdam (Vondelpark)', lat: 52.35799, lng: 4.86865 },
  { label: 'London (Hyde Park)', lat: 51.50727, lng: -0.16573 },
  { label: 'New York (Central Park)', lat: 40.77438, lng: -73.97082 },
];

type PositionListener = (coords: Coordinates) => void;

interface PersistedSimState {
  enabled: boolean;
  lat: number;
  lng: number;
  accuracy: number;
}

function loadInitialState(): PersistedSimState {
  const fallback: PersistedSimState = {
    enabled: true,
    lat: DEV_SIM_PRESETS[0].lat,
    lng: DEV_SIM_PRESETS[0].lng,
    accuracy: 12,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedSimState>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : fallback.enabled,
      lat: typeof parsed.lat === 'number' && Number.isFinite(parsed.lat) ? parsed.lat : fallback.lat,
      lng: typeof parsed.lng === 'number' && Number.isFinite(parsed.lng) ? parsed.lng : fallback.lng,
      accuracy:
        typeof parsed.accuracy === 'number' && Number.isFinite(parsed.accuracy)
          ? parsed.accuracy
          : fallback.accuracy,
    };
  } catch {
    return fallback;
  }
}

class DevSimController {
  private initial = loadInitialState();
  enabled = $state<boolean>(this.initial.enabled);
  lat = $state<number>(this.initial.lat);
  lng = $state<number>(this.initial.lng);
  accuracy = $state<number>(this.initial.accuracy);

  private listeners = new Set<PositionListener>();

  get isActive(): boolean {
    return Boolean(import.meta.env.DEV) && this.enabled;
  }

  getCurrentCoordinates(): Coordinates {
    return {
      lat: this.lat,
      lng: this.lng,
      accuracy: this.accuracy,
      timestamp: Date.now(),
    };
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.persist();
  }

  setPosition(lat: number, lng: number, accuracy = this.accuracy): void {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    this.lat = Number(lat.toFixed(6));
    this.lng = Number(lng.toFixed(6));
    this.accuracy = Math.max(1, Math.round(accuracy));
    this.persist();
    this.emit();
  }

  nudgeMeters(northMeters: number, eastMeters: number): void {
    const dLat = northMeters / 111_320;
    const cosLat = Math.max(0.01, Math.cos((this.lat * Math.PI) / 180));
    const dLng = eastMeters / (111_320 * cosLat);
    this.setPosition(this.lat + dLat, this.lng + dLng);
  }

  subscribe(listener: PositionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const coords = this.getCurrentCoordinates();
    for (const listener of this.listeners) {
      listener(coords);
    }
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      const payload: PersistedSimState = {
        enabled: this.enabled,
        lat: this.lat,
        lng: this.lng,
        accuracy: this.accuracy,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }
}

export const devSim = new DevSimController();

export function isDevSimActive(): boolean {
  return devSim.isActive;
}
