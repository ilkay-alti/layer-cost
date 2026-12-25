import type { CurrencyCode } from '@/lib/format';
import type { PrintJobDTO, SpoolDTO } from '@/lib/repository/types';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }

  let str = String(value);
  let mustQuote = false;

  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
    mustQuote = true;
  }

  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    mustQuote = true;
  }

  if (mustQuote) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvDocument(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => row.map(escapeCsvCell).join(';')),
  ];
  // Excel Türkçe karakter desteği için UTF-8 BOM + CRLF
  return `\uFEFF${lines.join('\r\n')}`;
}

const SPOOL_STATUS_TR: Record<SpoolDTO['status'], string> = {
  ACTIVE: 'Aktif',
  LOW: 'Kritik Stok',
  EMPTY: 'Tükendi',
  ARCHIVED: 'Arşiv',
};

const JOB_STATUS_TR: Record<PrintJobDTO['status'], string> = {
  QUEUED: 'Sırada',
  PRINTING: 'Basılıyor',
  COMPLETED: 'Tamamlandı',
  FAILED: 'Başarısız',
  CANCELLED: 'İptal',
};

export function buildSpoolsCsv(spools: SpoolDTO[], currency: CurrencyCode): string {
  const headers = [
    'Marka',
    'Makara Adı',
    'Materyal',
    'Renk',
    'HEX',
    'Başlangıç (g)',
    'Kalan (g)',
    'Dara (g)',
    `Alış Fiyatı (${currency})`,
    'Durum',
    'QR Kodu',
    'Notlar',
  ];

  const rows = spools.map((s) => [
    s.brand,
    s.name,
    s.material,
    s.colorName ?? '',
    s.colorHex,
    s.initialWeightGrams,
    s.remainingGrams,
    s.tareWeightGrams ?? '',
    s.purchasePrice,
    SPOOL_STATUS_TR[s.status],
    s.qrToken,
    s.notes ?? '',
  ]);

  return buildCsvDocument(headers, rows);
}

export function buildJobsCsv(jobs: PrintJobDTO[], currency: CurrencyCode): string {
  const headers = [
    'Baskı Başlığı',
    'Durum',
    'Adet',
    'Hata Tamamlanma (%)',
    'Süre (sn)',
    'Harcanan Filament (g)',
    `Gerçekleşen COGS (${currency})`,
    `Satış Tutarı (${currency})`,
    'Geri Alındı',
    'Tarih',
    'Notlar',
  ];

  const rows = jobs.map((j) => [
    j.title,
    JOB_STATUS_TR[j.status],
    j.quantity,
    j.failureCompletionPct ?? '',
    j.actualPrintTimeSeconds,
    j.totalDeductedGrams,
    j.realizedCogs,
    j.salePrice ?? '',
    j.revertedAt ? 'Evet' : 'Hayır',
    j.createdAt,
    j.notes ?? '',
  ]);

  return buildCsvDocument(headers, rows);
}

export function downloadCsv(filename: string, csvContent: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
