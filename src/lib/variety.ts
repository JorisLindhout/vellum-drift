import type { QuestSeed } from '../../shared/types';

// Remembers recently used story elements in localStorage so new walks avoid repeating them.
// Storage is passed in (rather than read from window) so the logic can run in Node tests.

export type VarietyStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface SeedHistory {
  title: string[];
  patronOrVoice: string[];
  keyObject: string[];
  premise: string[];
}

export interface VarietyHistory {
  seeds: SeedHistory;
  // Shuffle-bag state: values drawn since the pool last ran out, keyed by pool name.
  drawn: Record<string, string[]>;
}

const STORAGE_KEY = 'vellum-drift:variety:v1';
const RECENT_SEED_LIMIT = 12;

function emptyHistory(): VarietyHistory {
  return {
    seeds: { title: [], patronOrVoice: [], keyObject: [], premise: [] },
    drawn: {},
  };
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function browserStorage(): VarietyStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadVariety(storage: VarietyStorage | null): VarietyHistory {
  if (!storage) return emptyHistory();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return emptyHistory();
    const parsed = JSON.parse(raw) as Partial<VarietyHistory>;
    const drawn: Record<string, string[]> = {};
    if (parsed.drawn && typeof parsed.drawn === 'object') {
      for (const [key, values] of Object.entries(parsed.drawn)) {
        drawn[key] = asStringArray(values);
      }
    }
    return {
      seeds: {
        title: asStringArray(parsed.seeds?.title),
        patronOrVoice: asStringArray(parsed.seeds?.patronOrVoice),
        keyObject: asStringArray(parsed.seeds?.keyObject),
        premise: asStringArray(parsed.seeds?.premise),
      },
      drawn,
    };
  } catch {
    return emptyHistory();
  }
}

function saveVariety(storage: VarietyStorage | null, history: VarietyHistory): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage quota errors; variety is a nice-to-have
  }
}

function pushRecent(list: string[], value: string): string[] {
  return [...list.filter((item) => item !== value), value].slice(-RECENT_SEED_LIMIT);
}

export function rememberSeed(
  storage: VarietyStorage | null,
  seed: Pick<QuestSeed, 'title' | 'patronOrVoice' | 'keyObject' | 'premise'>
): void {
  const history = loadVariety(storage);
  history.seeds = {
    title: pushRecent(history.seeds.title, seed.title),
    patronOrVoice: pushRecent(history.seeds.patronOrVoice, seed.patronOrVoice),
    keyObject: pushRecent(history.seeds.keyObject, seed.keyObject),
    premise: pushRecent(history.seeds.premise, seed.premise),
  };
  saveVariety(storage, history);
}

// Draws one option that has not been drawn from this pool yet. When every option has been used,
// the pool starts over. Works like a shuffle bag, so nothing repeats until the pool is exhausted.
export function pickUnused(
  storage: VarietyStorage | null,
  poolKey: string,
  options: string[],
  random: () => number = Math.random
): string {
  const history = loadVariety(storage);
  let used = (history.drawn[poolKey] ?? []).filter((value) => options.includes(value));
  let available = options.filter((option) => !used.includes(option));
  if (available.length === 0) {
    used = [];
    available = [...options];
  }
  const choice = available[Math.floor(random() * available.length)];
  history.drawn[poolKey] = [...used, choice];
  saveVariety(storage, history);
  return choice;
}
