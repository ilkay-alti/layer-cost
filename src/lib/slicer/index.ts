import { parse3mfBuffer } from './parse-3mf';
import { parseGcodeText } from './parse-gcode';
import { downscaleThumbnailToWebp } from './thumbnail';
import type { ParsedSliceResult } from './types';

export * from './types';
export * from './color-match';
export { parse3mfBuffer } from './parse-3mf';
export { parseGcodeText } from './parse-gcode';
export { downscaleThumbnailToWebp } from './thumbnail';

const MAX_SLICER_FILE_BYTES = 50 * 1024 * 1024;

export async function parseSlicerFile(file: File): Promise<ParsedSliceResult> {
  if (typeof file.size === 'number' && file.size > MAX_SLICER_FILE_BYTES) {
    throw new Error('Dosya boyutu güvenlik sınırını (50 MB) aşıyor.');
  }

  const lower = file.name.toLowerCase();
  let result: ParsedSliceResult;

  if (lower.endsWith('.3mf')) {
    const buffer = await file.arrayBuffer();
    result = await parse3mfBuffer(buffer, file.name);
  } else if (lower.endsWith('.gcode') || lower.endsWith('.gco') || lower.endsWith('.g')) {
    const text = await file.text();
    result = parseGcodeText(text, file.name);
  } else {
    throw new Error('Desteklenmeyen dosya türü. Lütfen .3mf veya .gcode dosyası seçin.');
  }

  const platesWithOptimizedThumbnails = await Promise.all(
    result.plates.map(async (plate) => ({
      ...plate,
      thumbnailDataUrl: await downscaleThumbnailToWebp(plate.thumbnailDataUrl),
    })),
  );

  return {
    ...result,
    plates: platesWithOptimizedThumbnails,
  };
}
