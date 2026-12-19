import type { StopRecord } from '../../shared/types';

export interface MapFragment {
  stop: StopRecord;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotation: number;
  polygonPath: string;
  clipId: string;
  streetLines: { x1: number; y1: number; x2: number; y2: number }[];
  shortLabel: string;
}

export interface DriftArrow {
  id: string;
  path: string;
  kind: 'direct' | 'drift' | 'partial';
  midX: number;
  midY: number;
}

export interface PsychogeoLayout {
  width: number;
  height: number;
  fragments: MapFragment[];
  arrows: DriftArrow[];
}

/** Simple deterministic PRNG (Mulberry32) seeded from a string. */
function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build an irregular torn-paper polygon around (0, 0). */
function buildTornPolygon(rx: number, ry: number, rand: () => number): string {
  const vertices = 11;
  const pts: [number, number][] = [];
  for (let i = 0; i < vertices; i++) {
    const angle = (i / vertices) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const jitter = 0.8 + rand() * 0.32;
    const x = Math.cos(angle) * rx * jitter;
    const y = Math.sin(angle) * ry * jitter;
    pts.push([Number(x.toFixed(1)), Number(y.toFixed(1))]);
  }
  return (
    pts
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`)
      .join(' ') + ' Z'
  );
}

/** Build faint street-grid lines inside a fragment's local coordinate space. */
function buildStreetLines(
  rx: number,
  ry: number,
  rand: () => number
): { x1: number; y1: number; x2: number; y2: number }[] {
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const baseAngle = (rand() - 0.5) * 0.7;
  const cos = Math.cos(baseAngle);
  const sin = Math.sin(baseAngle);
  const extent = Math.max(rx, ry) * 1.45;

  // Primary avenues
  for (let i = -2; i <= 2; i++) {
    const offset = i * (ry * 0.36) + (rand() - 0.5) * 5;
    lines.push({
      x1: Number((-extent * cos - offset * sin).toFixed(1)),
      y1: Number((-extent * sin + offset * cos).toFixed(1)),
      x2: Number((extent * cos - offset * sin).toFixed(1)),
      y2: Number((extent * sin + offset * cos).toFixed(1)),
    });
  }

  // Cross streets
  const crossAngle = baseAngle + Math.PI / 2 + (rand() - 0.5) * 0.28;
  const cCos = Math.cos(crossAngle);
  const cSin = Math.sin(crossAngle);
  for (let i = -2; i <= 2; i++) {
    const offset = i * (rx * 0.38) + (rand() - 0.5) * 6;
    lines.push({
      x1: Number((-extent * cCos - offset * cSin).toFixed(1)),
      y1: Number((-extent * cSin + offset * cCos).toFixed(1)),
      x2: Number((extent * cCos - offset * cSin).toFixed(1)),
      y2: Number((extent * cSin + offset * cCos).toFixed(1)),
    });
  }

  return lines;
}

function truncatePlace(place: string, maxLen = 22): string {
  if (place.length <= maxLen) return place;
  return `${place.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Generates a Naked City-inspired psychogeographic plate layout:
 * torn-paper place fragments arranged in an organic alternating drift
 * connected by sweeping curved arrows.
 */
export function buildPsychogeoLayout(stops: StopRecord[]): PsychogeoLayout {
  const width = 420;
  if (stops.length === 0) {
    return { width, height: 180, fragments: [], arrows: [] };
  }

  const topPad = 78;
  const bottomPad = 78;
  const rowStep = stops.length <= 2 ? 128 : 114;
  const height = Math.max(220, topPad + bottomPad + (stops.length - 1) * rowStep);

  const fragments: MapFragment[] = stops.map((stop, i) => {
    const rand = mulberry32(hashString(`${stop.id}:${stop.index}:${stop.place}`));
    const rx = 64 + rand() * 14;
    const ry = 36 + rand() * 8;

    let cx: number;
    if (stops.length === 1) {
      cx = width / 2;
    } else {
      // Alternate left / right with organic psychogeographic drift
      const side = i % 2 === 0 ? -1 : 1;
      const lateral = 68 + rand() * 34;
      cx = width / 2 + side * lateral;
      // Keep comfortably inside viewport
      cx = Math.max(rx + 26, Math.min(width - rx - 26, cx));
    }

    const cy = topPad + i * rowStep + (rand() - 0.5) * 14;
    const rotation = Number(((rand() - 0.5) * 9).toFixed(1));

    return {
      stop,
      cx: Number(cx.toFixed(1)),
      cy: Number(cy.toFixed(1)),
      rx: Number(rx.toFixed(1)),
      ry: Number(ry.toFixed(1)),
      rotation,
      polygonPath: buildTornPolygon(rx, ry, rand),
      clipId: `frag-clip-${stop.index}-${hashString(stop.id) % 10000}`,
      streetLines: buildStreetLines(rx, ry, rand),
      shortLabel: truncatePlace(stop.place),
    };
  });

  const arrows: DriftArrow[] = [];
  for (let i = 0; i < fragments.length - 1; i++) {
    const from = fragments[i];
    const to = fragments[i + 1];

    const dx = to.cx - from.cx;
    const dy = to.cy - from.cy;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    // Start and end just outside each fragment's approximate boundary
    const startX = from.cx + ux * (from.rx * 0.62);
    const startY = from.cy + uy * (from.ry * 0.88);
    const endX = to.cx - ux * (to.rx * 0.68);
    const endY = to.cy - uy * (to.ry * 0.94);

    // Perpendicular curve bow — alternate sweep direction for Naked City energy
    const px = -uy;
    const py = ux;
    const sweepSign = i % 2 === 0 ? 1 : -1;
    const curveStrength = Math.min(54, Math.max(26, dist * 0.28)) * sweepSign;

    const midX = (startX + endX) / 2 + px * curveStrength;
    const midY = (startY + endY) / 2 + py * curveStrength;

    const kind: DriftArrow['kind'] = to.stop.wasPartialTrail
      ? 'partial'
      : to.stop.outcome === 'off_route_drift' || to.stop.outcome === 'drift'
        ? 'drift'
        : 'direct';

    arrows.push({
      id: `arrow-${from.stop.id}-${to.stop.id}`,
      path: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
      kind,
      midX: Number(midX.toFixed(1)),
      midY: Number(midY.toFixed(1)),
    });
  }

  return { width, height, fragments, arrows };
}
