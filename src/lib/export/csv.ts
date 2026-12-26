import type { CurrencyCode } from '@/lib/format';
import type { FinancialPnlSummary } from '@/lib/finance/pnl';
import type { SpoolReorderPlan } from '@/lib/warehouse/reorder';
import type {
  DeliveryStatus,
  PartnerDeliveryDTO,
  PartnerType,
  PrintJobDTO,
  SalesPartnerDTO,
  SpoolDTO,
} from '@/lib/repository/types';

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

const PARTNER_TYPE_TR: Record<PartnerType, string> = {
  CONSIGNMENT: 'Konsinye (Satış Sonrası)',
  WHOLESALE: 'Peşin / Toptan',
  ONLINE: 'Pazaryeri / Online',
};

export function buildPartnersCsv(partners: SalesPartnerDTO[], currency: CurrencyCode): string {
  const headers = [
    'Satış Noktası',
    'Ödeme Modeli',
    'Bayideki Stok',
    'Toplam Teslim',
    'Toplam Satılan',
    `Konsinye Stok Değeri (${currency})`,
    `Toplam Hakediş (${currency})`,
    `Tahsil Edilen (${currency})`,
    `Bekleyen Alacak (${currency})`,
    `Tahmini Net Kâr (${currency})`,
    'Yetkili',
    'Telefon',
    'Konum',
  ];

  const rows = partners.map((p) => [
    p.name,
    PARTNER_TYPE_TR[p.type],
    p.summary.currentStockQty,
    p.summary.deliveredTotalQty,
    p.summary.soldTotalQty,
    p.summary.consignmentStockValue,
    p.summary.totalReceivable,
    p.summary.totalCollected,
    p.summary.pendingReceivable,
    p.summary.estimatedProfit,
    p.contactName ?? '',
    p.phone ?? '',
    p.location ?? '',
  ]);

  return buildCsvDocument(headers, rows);
}

export function buildPartnerDeliveriesCsv(
  partnerName: string,
  deliveries: PartnerDeliveryDTO[],
  currency: CurrencyCode,
): string {
  const headers = [
    'Satış Noktası',
    'Teslimat Tarihi',
    'Ödeme Modeli',
    'Parça',
    'Adet',
    `Raf Fiyatı (${currency})`,
    'Komisyon (%)',
    `Anlaşmalı Birim Fiyat (${currency})`,
    `Satır Toplamı (${currency})`,
    'Notlar',
  ];

  const rows: Array<Array<string | number | null | undefined>> = [];
  for (const del of deliveries) {
    for (const item of del.items) {
      rows.push([
        partnerName,
        del.deliveryDate,
        PARTNER_TYPE_TR[del.billingMode],
        item.projectNameSnapshot,
        item.quantity,
        item.shelfPrice ?? '',
        item.commissionPct,
        item.agreedUnitPrice,
        Number((item.quantity * item.agreedUnitPrice).toFixed(2)),
        del.notes ?? '',
      ]);
    }
  }

  return buildCsvDocument(headers, rows);
}

const DELIVERY_STATUS_TR: Record<DeliveryStatus, string> = {
  PREPARING: 'Hazırlanıyor',
  IN_TRANSIT: 'Yolda / Kargoda',
  DELIVERED: 'Teslim Edildi',
  CANCELLED: 'İptal Edildi',
};

export function buildAllDeliveriesCsv(
  deliveries: PartnerDeliveryDTO[],
  currency: CurrencyCode,
): string {
  const headers = [
    'Sevkiyat ID',
    'Satış Noktası',
    'Durum',
    'Model',
    'Sevkiyat Tarihi',
    'Kargo Takip No',
    'Teslim Alan',
    'Ürün Kalemleri',
    'Toplam Adet',
    `Toplam Tutar (${currency})`,
    'Notlar',
  ];

  const rows = deliveries.map((d) => [
    d.id,
    d.partnerName ?? d.partnerId,
    DELIVERY_STATUS_TR[d.status],
    PARTNER_TYPE_TR[d.billingMode],
    d.deliveryDate,
    d.trackingCode ?? '',
    d.recipientName ?? '',
    d.items.map((i) => `${i.projectNameSnapshot} x${i.quantity}`).join(', '),
    d.items.reduce((sum, i) => sum + i.quantity, 0),
    d.totalAgreedAmount,
    d.notes ?? '',
  ]);

  return buildCsvDocument(headers, rows);
}

export function buildReorderCsv(plan: SpoolReorderPlan, currency: CurrencyCode): string {
  const reasonTr = {
    MRP_SHORTAGE: 'Aktif İş MRP Eksiği',
    EMPTY: 'Tükendi',
    LOW_STOCK: 'Kritik Stok',
  };

  const headers = [
    'Marka',
    'Makara Adı',
    'Materyal',
    'Sebep',
    'Kalan (g)',
    'MRP Eksiği (g)',
    'Önerilen Sipariş (Makara)',
    `Birim Fiyat (${currency})`,
    `Tahmini Tutar (${currency})`,
  ];

  const rows = plan.items.map((item) => [
    item.brand,
    item.name,
    item.material,
    reasonTr[item.reason],
    item.remainingGrams,
    item.activeMrpDeficitGrams,
    item.recommendedSpools,
    item.estimatedUnitCost,
    item.estimatedLineTotal,
  ]);

  return buildCsvDocument(headers, rows);
}

export function buildPnlCsv(pnl: FinancialPnlSummary, currency: CurrencyCode): string {
  const headers = ['Kalem', `Tutar (${currency})`, 'Not'];
  const rows: Array<Array<string | number>> = [
    [
      'Doğrudan Baskı Geliri',
      pnl.directPrintRevenue,
      `${pnl.completedJobCount} tamamlanan baskı`,
    ],
    ['Bayi / Konsinye Geliri', pnl.partnerRevenue, `${pnl.topPartners.length} satış noktası`],
    ['Toplam Brüt Gelir', pnl.totalRevenue, `Dönem: ${pnl.range}`],
    ['Üretim Maliyeti (COGS)', -pnl.productionCogs, 'Gerçekleşen üretim maliyeti'],
    [
      'Başarısız Baskı Fire Zararı',
      -pnl.failureWasteLoss,
      `${pnl.failedJobCount} hatalı baskı (%${pnl.failureRatePct})`,
    ],
    ['Net Kâr', pnl.netProfit, `Net Marj: %${pnl.netMarginPct}`],
    ['Tahsil Edilen Nakit (Bayiler)', pnl.totalCollectedCash, 'Dönem tahsilatları'],
    ['Bekleyen Bayi Alacağı', pnl.totalPendingReceivable, 'Güncel açık bakiye'],
    ['Filament Stok Varlık Değeri', pnl.inventoryAssetValue, 'Aktif makaralar'],
  ];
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
