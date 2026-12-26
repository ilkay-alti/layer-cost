import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';
import {
  normalizeHexColor,
  normalizeMaterial,
  type ParsedFilament,
  type ParsedPlate,
  type ParsedSliceResult,
} from './types';

type XmlRecord = Record<string, unknown>;

function toArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function getAttr(node: XmlRecord, name: string): string | undefined {
  const value = node[`@_${name}`];
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

function toNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const parsed = Number.parseFloat(raw.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function extractBase64PngDataUrl(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 =
    typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return `data:image/png;base64,${base64}`;
}

const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 500;
const MAX_XML_LENGTH = 2 * 1024 * 1024;
const MAX_THUMBNAIL_RAW_BYTES = 5 * 1024 * 1024;
const MAX_PLATES = 64;

export async function parse3mfBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
): Promise<ParsedSliceResult> {
  const byteLength = buffer instanceof Uint8Array ? buffer.byteLength : buffer.byteLength;
  if (byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error('Dosya boyutu güvenlik sınırını (50 MB) aşıyor.');
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error(`"${fileName}" geçerli bir .3mf (ZIP) arşivi değil veya dosya bozuk.`);
  }

  const allEntries = Object.values(zip.files);
  if (allEntries.length > MAX_ZIP_ENTRIES) {
    throw new Error('Arşiv güvenlik sınırından fazla dosya içeriyor.');
  }

  const sliceInfoEntry =
    zip.file('Metadata/slice_info.config') ??
    allEntries.find((f) => f.name.toLowerCase().endsWith('slice_info.config'));

  if (!sliceInfoEntry) {
    throw new Error(
      'Bu .3mf dosyasında "Metadata/slice_info.config" bulunamadı. Lütfen modeli Bambu Studio veya OrcaSlicer içinde dilimledikten (Slice) sonra dışa aktarın.',
    );
  }

  const xmlText = await sliceInfoEntry.async('text');
  if (xmlText.length > MAX_XML_LENGTH) {
    throw new Error('slice_info.config boyutu güvenlik sınırını (2 MB) aşıyor.');
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseAttributeValue: false,
    trimValues: true,
    processEntities: false,
    allowBooleanAttributes: false,
  });

  let parsedXml: XmlRecord;
  try {
    parsedXml = parser.parse(xmlText) as XmlRecord;
  } catch {
    throw new Error('Metadata/slice_info.config XML yapısı okunamadı.');
  }

  const configNode = (parsedXml.config ?? parsedXml) as XmlRecord;
  const rawPlates = toArray(configNode.plate as XmlRecord | XmlRecord[] | undefined).slice(
    0,
    MAX_PLATES,
  );

  if (rawPlates.length === 0) {
    throw new Error(
      'slice_info.config içinde herhangi bir baskı tablası (plate) verisi bulunamadı.',
    );
  }

  const headerNode = configNode.header as XmlRecord | undefined;
  const headerItems = toArray(headerNode?.header_item as XmlRecord | XmlRecord[] | undefined);
  const slicerName =
    headerItems
      .find((item) => getAttr(item, 'key')?.toLowerCase().includes('client'))
      ?.['@_value']?.toString() ?? 'Bambu Studio / OrcaSlicer';

  const plates: ParsedPlate[] = [];

  for (let i = 0; i < rawPlates.length; i++) {
    const plateNode = rawPlates[i]!;
    const metaItems = toArray(plateNode.metadata as XmlRecord | XmlRecord[] | undefined);
    const metaMap = new Map<string, string>();
    for (const item of metaItems) {
      const key = getAttr(item, 'key');
      const value = getAttr(item, 'value');
      if (key && value !== undefined) {
        metaMap.set(key.toLowerCase(), value);
      }
    }

    const plateIndex = Number.parseInt(metaMap.get('index') ?? String(i + 1), 10) || i + 1;
    const plateName = metaMap.get('name') ?? `Tabla ${plateIndex}`;
    const printerModelId = metaMap.get('printer_model_id') ?? null;
    const nozzleRaw = metaMap.get('nozzle_diameters') ?? metaMap.get('nozzle_diameter');
    const nozzleDiameterMm = nozzleRaw ? toNumber(nozzleRaw.split(',')[0]) || null : null;
    const printTimeSeconds = Math.round(toNumber(metaMap.get('prediction')));
    const metaWeight = toNumber(metaMap.get('weight'));

    const rawFilaments = toArray(plateNode.filament as XmlRecord | XmlRecord[] | undefined);
    const filaments: ParsedFilament[] = rawFilaments.map((filNode, fIdx) => {
      const slotIndex =
        Number.parseInt(getAttr(filNode, 'id') ?? String(fIdx + 1), 10) || fIdx + 1;
      const rawMaterial = getAttr(filNode, 'type') ?? 'PLA';
      const colorHex = normalizeHexColor(getAttr(filNode, 'color'));
      const modelGrams = toNumber(getAttr(filNode, 'used_g'));
      const flushGrams =
        toNumber(getAttr(filNode, 'flush')) || toNumber(getAttr(filNode, 'flush_g'));

      return {
        slotIndex,
        material: normalizeMaterial(rawMaterial),
        rawMaterial,
        colorHex,
        modelGrams,
        flushGrams,
      };
    });

    const summedModel = filaments.reduce((sum, f) => sum + f.modelGrams, 0);
    const flushWeightGrams = filaments.reduce((sum, f) => sum + f.flushGrams, 0);
    const totalWeightGrams = metaWeight > 0 ? metaWeight : summedModel + flushWeightGrams;

    const thumbCandidates = [
      `Metadata/plate_${plateIndex}.png`,
      `Metadata/plate_${plateIndex}_small.png`,
      `Metadata/plate_no_light_${plateIndex}.png`,
    ];
    let thumbnailDataUrl: string | null = null;
    for (const candidatePath of thumbCandidates) {
      const entry = zip.file(candidatePath);
      if (entry) {
        const bytes = await entry.async('uint8array');
        if (bytes.byteLength <= MAX_THUMBNAIL_RAW_BYTES) {
          thumbnailDataUrl = extractBase64PngDataUrl(bytes);
        }
        break;
      }
    }

    plates.push({
      index: plateIndex,
      name: plateName,
      printerModelId,
      nozzleDiameterMm,
      printTimeSeconds,
      totalWeightGrams,
      flushWeightGrams,
      thumbnailDataUrl,
      filaments,
    });
  }

  return {
    fileName,
    fileType: 'THREE_MF',
    slicerName,
    plates,
  };
}
