import { normalizeHexColor, type FilamentMaterial } from './types';

export interface MatchableSpool {
  id: string;
  material: FilamentMaterial;
  colorHex: string;
  status: 'ACTIVE' | 'LOW' | 'EMPTY' | 'ARCHIVED';
  remainingGrams: number;
}

interface LabColor {
  L: number;
  a: number;
  b: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex).slice(1);
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return [r, g, b];
}

function srgbToLinear(channel: number): number {
  const v = channel / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbToLab(hex: string): LabColor {
  const [r, g, b] = hexToRgb(hex);
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  // D65 referans beyazı
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function colorDistanceDeltaE(hexA: string, hexB: string): number {
  const labA = rgbToLab(hexA);
  const labB = rgbToLab(hexB);
  const dL = labA.L - labB.L;
  const da = labA.a - labB.a;
  const db = labA.b - labB.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

export function matchFilamentToSpool<T extends MatchableSpool>(
  target: { material: FilamentMaterial; colorHex: string },
  spools: T[],
): T | null {
  const available = spools.filter(
    (s) => s.status !== 'EMPTY' && s.status !== 'ARCHIVED' && s.remainingGrams > 0,
  );
  if (available.length === 0) return null;

  const sameMaterial = available.filter((s) => s.material === target.material);
  const pool = sameMaterial.length > 0 ? sameMaterial : available;

  let best: T = pool[0]!;
  let bestDistance = colorDistanceDeltaE(target.colorHex, best.colorHex);

  for (let i = 1; i < pool.length; i++) {
    const candidate = pool[i]!;
    const dist = colorDistanceDeltaE(target.colorHex, candidate.colorHex);
    const isCloser = dist < bestDistance - 0.001;
    const isTieWithMoreStock =
      Math.abs(dist - bestDistance) <= 0.001 && candidate.remainingGrams > best.remainingGrams;
    if (isCloser || isTieWithMoreStock) {
      best = candidate;
      bestDistance = dist;
    }
  }

  return best;
}
