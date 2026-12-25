import JSZip from 'jszip';
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crcValue = crc32(Buffer.concat([typeBuf, data])) >>> 0;
  crcBuf.writeUInt32BE(crcValue, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createProceduralPng(width, height, primaryRgb, secondaryRgb, accentRgb) {
  const raw = Buffer.alloc((width * 4 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = x - width / 2;
      const dy = y - height / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const isLayerLine = y % 6 === 0;

      let rgb = [17, 17, 22]; // koyu tabla arka planı
      // İzometrik katmanlı parça silüeti
      if (Math.abs(dx) < width * 0.36 && Math.abs(dy) < height * 0.36) {
        const edge = Math.abs(dx) > width * 0.31 || Math.abs(dy) > height * 0.31;
        if (edge) {
          rgb = [39, 39, 46];
        } else if (dist < width * 0.14) {
          rgb = accentRgb;
        } else if (y > height * 0.48) {
          rgb = primaryRgb;
        } else {
          rgb = secondaryRgb;
        }
        if (isLayerLine) {
          rgb = rgb.map((c) => Math.max(0, c - 18));
        }
      }

      raw[idx] = rgb[0];
      raw[idx + 1] = rgb[1];
      raw[idx + 2] = rgb[2];
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function main() {
  const zip = new JSZip();

  const sliceInfoXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="BambuStudio"/>
    <header_item key="X-BBL-Client-Version" value="01.10.01.50"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="name" value="Çok Renkli Masa Organizeri (Gövde)"/>
    <metadata key="printer_model_id" value="BL-P001"/>
    <metadata key="nozzle_diameters" value="0.4"/>
    <metadata key="prediction" value="12480"/>
    <metadata key="weight" value="148.6"/>
    <filament id="1" type="PLA" color="#1E293B" used_m="27.4" used_g="82.4" flush="14.2"/>
    <filament id="2" type="PLA" color="#F97316" used_m="11.2" used_g="33.8" flush="9.4"/>
    <filament id="3" type="PLA" color="#F8FAFC" used_m="2.9" used_g="8.8" flush="0"/>
  </plate>
  <plate>
    <metadata key="index" value="2"/>
    <metadata key="name" value="Kapak ve Bölme Klipsleri"/>
    <metadata key="printer_model_id" value="BL-P001"/>
    <metadata key="nozzle_diameters" value="0.4"/>
    <metadata key="prediction" value="4320"/>
    <metadata key="weight" value="46.2"/>
    <filament id="1" type="PETG" color="#1D4ED8" used_m="12.1" used_g="36.4" flush="3.2"/>
    <filament id="2" type="PLA" color="#F8FAFC" used_m="2.2" used_g="6.6" flush="0"/>
  </plate>
</config>`;

  zip.file('Metadata/slice_info.config', sliceInfoXml);
  zip.file(
    'Metadata/plate_1.png',
    createProceduralPng(128, 128, [30, 41, 59], [249, 115, 22], [248, 250, 252]),
  );
  zip.file(
    'Metadata/plate_2.png',
    createProceduralPng(128, 128, [29, 78, 216], [56, 189, 248], [248, 250, 252]),
  );
  zip.file(
    '3D/3dmodel.model',
    '<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources/><build/></model>',
  );

  const outputDir = path.resolve(process.cwd(), 'public/samples');
  mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, 'ornek-cok-renkli.3mf');
  const content = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  writeFileSync(outputPath, content);
  console.warn(`Örnek .3mf dosyası oluşturuldu: ${outputPath} (${content.length} bayt)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
