import { readFileSync } from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parse3mfBuffer } from './parse-3mf';

// Minimal geçerli 1x1 PNG baytları
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function buildTest3mf(xml: string, includeThumbnail = true): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file('Metadata/slice_info.config', xml);
  if (includeThumbnail) {
    zip.file('Metadata/plate_1.png', TINY_PNG);
    zip.file('Metadata/plate_2.png', TINY_PNG);
  }
  return zip.generateAsync({ type: 'arraybuffer' });
}

describe('.3mf ayrıştırıcı (Bambu Studio / OrcaSlicer)', () => {
  it('çok tablalı Bambu Studio .3mf dosyasını, filamentleri ve purge ağırlığını çıkarır', async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="slicer"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="name" value="Ana Gövde"/>
    <metadata key="printer_model_id" value="BL-P001"/>
    <metadata key="nozzle_diameters" value="0.4"/>
    <metadata key="prediction" value="5400"/>
    <metadata key="weight" value="95.5"/>
    <filament id="1" type="PLA" color="#1E293B" used_m="20.1" used_g="60.5" flush="12.0"/>
    <filament id="2" type="PLA" color="#F97316" used_m="7.5" used_g="23.0" flush="8.5"/>
  </plate>
  <plate>
    <metadata key="index" value="2"/>
    <metadata key="name" value="Kapak Parçası"/>
    <metadata key="printer_model_id" value="BL-P001"/>
    <metadata key="nozzle_diameters" value="0.4"/>
    <metadata key="prediction" value="1800"/>
    <metadata key="weight" value="24.2"/>
    <filament id="1" type="PETG" color="#1D4ED8" used_m="8.0" used_g="24.2"/>
  </plate>
</config>`;

    const buffer = await buildTest3mf(xml, true);
    const result = await parse3mfBuffer(buffer, 'test-cok-renkli.3mf');

    expect(result.fileType).toBe('THREE_MF');
    expect(result.fileName).toBe('test-cok-renkli.3mf');
    expect(result.plates).toHaveLength(2);

    const plate1 = result.plates[0]!;
    expect(plate1.index).toBe(1);
    expect(plate1.name).toBe('Ana Gövde');
    expect(plate1.printerModelId).toBe('BL-P001');
    expect(plate1.nozzleDiameterMm).toBeCloseTo(0.4, 2);
    expect(plate1.printTimeSeconds).toBe(5400);
    expect(plate1.totalWeightGrams).toBeCloseTo(95.5, 2);
    expect(plate1.flushWeightGrams).toBeCloseTo(20.5, 2);
    expect(plate1.thumbnailDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(plate1.filaments).toHaveLength(2);
    expect(plate1.filaments[0]).toMatchObject({
      slotIndex: 1,
      material: 'PLA',
      colorHex: '#1E293B',
      modelGrams: 60.5,
      flushGrams: 12,
    });
    expect(plate1.filaments[1]).toMatchObject({
      slotIndex: 2,
      material: 'PLA',
      colorHex: '#F97316',
      modelGrams: 23,
      flushGrams: 8.5,
    });

    const plate2 = result.plates[1]!;
    expect(plate2.index).toBe(2);
    expect(plate2.name).toBe('Kapak Parçası');
    expect(plate2.filaments[0]?.material).toBe('PETG');
  });

  it('slice_info.config içinde tek tabla varsa (dizi olmayan XML node) doğru ayrıştırır', async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="prediction" value="3600"/>
    <metadata key="weight" value="42"/>
    <filament id="1" type="ABS" color="#DC2626" used_g="42"/>
  </plate>
</config>`;
    const buffer = await buildTest3mf(xml, false);
    const result = await parse3mfBuffer(buffer, 'tek-tabla.3mf');

    expect(result.plates).toHaveLength(1);
    expect(result.plates[0]?.thumbnailDataUrl).toBeNull();
    expect(result.plates[0]?.filaments[0]?.material).toBe('ABS');
  });

  it('bozuk ZIP dosyasında anlaşılır Türkçe hata fırlatır', async () => {
    const invalid = new TextEncoder().encode('bu bir zip dosyasi degil').buffer;
    await expect(parse3mfBuffer(invalid, 'bozuk.3mf')).rejects.toThrow(/\.3mf/i);
  });

  it('slice_info.config içermeyen .3mf dosyasında dilimlenmemiş uyarısı verir', async () => {
    const zip = new JSZip();
    zip.file('3D/3dmodel.model', '<model/>');
    const buffer = await zip.generateAsync({ type: 'arraybuffer' });

    await expect(parse3mfBuffer(buffer, 'ham-model.3mf')).rejects.toThrow(
      /slice_info\.config/i,
    );
  });

  it('uygulamadaki gerçek örnek public/samples/ornek-cok-renkli.3mf dosyasını eksiksiz ayrıştırır', async () => {
    const filePath = path.resolve(process.cwd(), 'public/samples/ornek-cok-renkli.3mf');
    const fileBytes = readFileSync(filePath);
    const result = await parse3mfBuffer(fileBytes, 'ornek-cok-renkli.3mf');

    expect(result.plates).toHaveLength(2);
    expect(result.plates[0]?.filaments).toHaveLength(3);
    expect(result.plates[0]?.thumbnailDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(result.plates[0]?.flushWeightGrams).toBeCloseTo(23.6, 2);
    expect(result.plates[1]?.filaments).toHaveLength(2);
  });
});
