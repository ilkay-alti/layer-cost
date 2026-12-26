import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  downscaleThumbnailToWebp,
  normalizeHexColor,
  normalizeMaterial,
  parseSlicerFile,
} from './index';

describe('Slicer Dosya Yönlendirici ve Thumbnail Optimizasyonu', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('.gcode dosyasını ayrıştırır ve desteklenmeyen dosya uzantılarını Türkçe hatayla reddeder', async () => {
    const gcodeContent = `; estimated printing time (normal mode) = 1h 30m 0s
; filament used [g] = 42.5
; filament_type = PETG
; filament_colour = #0EA5E9
G28
`;
    const gcodeFile = {
      name: 'kutu-kapak.gcode',
      text: async () => gcodeContent,
      arrayBuffer: async () => new ArrayBuffer(0),
    } as unknown as File;

    const parsed = await parseSlicerFile(gcodeFile);
    expect(parsed.fileType).toBe('GCODE');
    expect(parsed.plates).toHaveLength(1);
    expect(parsed.plates[0]!.printTimeSeconds).toBe(5400);
    expect(parsed.plates[0]!.totalWeightGrams).toBe(42.5);

    const badFile = {
      name: 'model.stl',
      text: async () => '',
      arrayBuffer: async () => new ArrayBuffer(0),
    } as unknown as File;
    await expect(parseSlicerFile(badFile)).rejects.toThrow(/Desteklenmeyen dosya türü/i);
  });

  it('gerçek .3mf örneğini parseSlicerFile üzerinden ayrıştırır', async () => {
    const sampleBytes = readFileSync(
      path.resolve(process.cwd(), 'public/samples/ornek-cok-renkli.3mf'),
    );
    const buffer = sampleBytes.buffer.slice(
      sampleBytes.byteOffset,
      sampleBytes.byteOffset + sampleBytes.byteLength,
    );

    // jsdom Image onerror/onload tetiklenmediği için tarayıcı dışı dalı test et
    const origImage = globalThis.Image;
    vi.stubGlobal('Image', undefined);

    try {
      const threeMfFile = {
        name: 'ornek-cok-renkli.3mf',
        arrayBuffer: async () => buffer,
        text: async () => '',
      } as unknown as File;

      const parsed = await parseSlicerFile(threeMfFile);
      expect(parsed.fileType).toBe('THREE_MF');
      expect(parsed.plates.length).toBe(2);
    } finally {
      vi.stubGlobal('Image', origImage);
    }
  });

  it('normalizeMaterial ve normalizeHexColor tüm varyantları standartlaştırır', () => {
    expect(normalizeMaterial('Bambu PLA Matte')).toBe('PLA');
    expect(normalizeMaterial('PETG-CF')).toBe('PETG');
    expect(normalizeMaterial('Nylon PA12')).toBe('PA');
    expect(normalizeMaterial('Polycarbonate')).toBe('PC');
    expect(normalizeMaterial('TPE 85A')).toBe('TPU');
    expect(normalizeMaterial('Bilinmeyen')).toBe('OTHER');

    expect(normalizeHexColor('f97316')).toBe('#F97316');
    expect(normalizeHexColor('#0af')).toBe('#00AAFF');
    expect(normalizeHexColor('bozuk')).toBe('#71717A');
  });

  it('downscaleThumbnailToWebp boş girdiyi null, aşırı büyük data URL’yi sınır dışı olduğu için null döner', async () => {
    expect(await downscaleThumbnailToWebp(null)).toBeNull();

    const origImage = globalThis.Image;
    vi.stubGlobal('Image', undefined);
    try {
      const small = 'data:image/png;base64,iVBORw0KGgo=';
      expect(await downscaleThumbnailToWebp(small)).toBe(small);

      const huge = `data:image/png;base64,${'A'.repeat(40_000)}`;
      expect(await downscaleThumbnailToWebp(huge)).toBeNull();
    } finally {
      vi.stubGlobal('Image', origImage);
    }
  });
});
