export type FilamentMaterial =
  'PLA' | 'PETG' | 'ABS' | 'ASA' | 'TPU' | 'PA' | 'PC' | 'PVA' | 'HIPS' | 'OTHER';

export interface ParsedFilament {
  slotIndex: number;
  material: FilamentMaterial;
  rawMaterial: string;
  colorHex: string;
  modelGrams: number;
  flushGrams: number;
}

export interface ParsedPlate {
  index: number;
  name: string;
  printerModelId: string | null;
  nozzleDiameterMm: number | null;
  printTimeSeconds: number;
  totalWeightGrams: number;
  flushWeightGrams: number;
  thumbnailDataUrl: string | null;
  filaments: ParsedFilament[];
}

export interface ParsedSliceResult {
  fileName: string;
  fileType: 'THREE_MF' | 'GCODE';
  slicerName: string | null;
  plates: ParsedPlate[];
}

export function normalizeMaterial(raw: string | undefined | null): FilamentMaterial {
  const upper = (raw ?? '').trim().toUpperCase();
  if (upper.includes('PETG')) return 'PETG';
  if (upper.includes('ASA')) return 'ASA';
  if (upper.includes('ABS')) return 'ABS';
  if (upper.includes('TPU') || upper.includes('TPE')) return 'TPU';
  if (upper.includes('PVA')) return 'PVA';
  if (upper.includes('HIPS')) return 'HIPS';
  if (upper.startsWith('PA') || upper.includes('NYLON')) return 'PA';
  if (upper.startsWith('PC') || upper.includes('POLYCARBONATE')) return 'PC';
  if (upper.includes('PLA')) return 'PLA';
  return 'OTHER';
}

export function normalizeHexColor(raw: string | undefined | null): string {
  const cleaned = (raw ?? '').trim();
  const match = cleaned.match(/^#?([0-9A-Fa-f]{6})/);
  if (match && match[1]) {
    return `#${match[1].toUpperCase()}`;
  }
  const shortMatch = cleaned.match(/^#?([0-9A-Fa-f]{3})$/);
  if (shortMatch && shortMatch[1]) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return '#71717A';
}
