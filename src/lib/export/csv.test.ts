import { describe, expect, it } from 'vitest';
import {
  buildJobsCsv,
  buildPartnerDeliveriesCsv,
  buildPartnersCsv,
  buildPnlCsv,
  buildSpoolsCsv,
  escapeCsvCell,
} from './csv';
import { createDemoSeed } from '@/lib/repository/demo-seed';

describe('Excel uyumlu CSV dışa aktarma (UTF-8 BOM ve güvenlik)', () => {
  it('CSV Formula Injection karakterlerini tek tırnak ile nötrler ancak negatif sayıları bozmaz', () => {
    expect(escapeCsvCell('=SUM(A1:A10)')).toBe('"\'=SUM(A1:A10)"');
    expect(escapeCsvCell('+cmd|"/c calc"')).toBe('"\'+cmd|""/c calc"""');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('-danger')).toBe('"\'-danger"');
    expect(escapeCsvCell(-45)).toBe('-45');
    expect(escapeCsvCell('Normal;Metin')).toBe('"Normal;Metin"');
    expect(escapeCsvCell('PLA Turuncu')).toBe('PLA Turuncu');
  });

  it('makara stoğu CSV çıktısı UTF-8 BOM ile başlar ve Türkçe başlıklar içerir', () => {
    const seed = createDemoSeed();
    const csv = buildSpoolsCsv(seed.spools, 'TRY');

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toContain('Marka;Makara Adı;Materyal');
    expect(lines.length).toBe(seed.spools.length + 1);
    expect(csv).toContain('PLA Matte Kömür');
    expect(csv).toContain('LC-PLA-KOMUR-01');
  });

  it('baskı geçmişi CSV çıktısı UTF-8 BOM, durum ve COGS alanlarını içerir', () => {
    const seed = createDemoSeed();
    const csv = buildJobsCsv(seed.jobs, 'TRY');

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toContain('Baskı Başlığı;Durum;Adet');
    expect(lines.length).toBe(seed.jobs.length + 1);
    expect(csv).toContain('Çok Renkli Masa Organizeri #14');
  });

  it('satış noktaları ve teslimatlar için UTF-8 BOM + Türkçe başlıklı CSV üretir', () => {
    const partnersCsv = buildPartnersCsv(
      [
        {
          id: 'p1',
          name: 'Kadıköy Kafe',
          type: 'CONSIGNMENT',
          contactName: 'Mert',
          phone: '0555 000 0000',
          location: 'Kadıköy',
          defaultCommissionPct: 20,
          notes: null,
          isActive: true,
          createdAt: '2026-12-20T10:00:00.000Z',
          summary: {
            currentStockQty: 5,
            deliveredTotalQty: 12,
            soldTotalQty: 7,
            returnedTotalQty: 0,
            consignmentStockValue: 2800,
            totalReceivable: 3920,
            totalCollected: 2000,
            pendingReceivable: 1920,
            estimatedProfit: 1820,
          },
        },
      ],
      'TRY',
    );
    expect(partnersCsv.startsWith('\uFEFF')).toBe(true);
    expect(partnersCsv).toContain('Satış Noktası;Ödeme Modeli;Bayideki Stok');
    expect(partnersCsv).toContain('Kadıköy Kafe');
    expect(partnersCsv).toContain('1920');

    const deliveriesCsv = buildPartnerDeliveriesCsv(
      'Kadıköy Kafe',
      [
        {
          id: 'd1',
          partnerId: 'p1',
          status: 'DELIVERED',
          deliveryDate: '2026-12-20T10:00:00.000Z',
          dispatchedAt: '2026-12-20T10:00:00.000Z',
          deliveredAt: '2026-12-20T10:00:00.000Z',
          trackingCode: null,
          recipientName: null,
          billingMode: 'CONSIGNMENT',
          totalAgreedAmount: 2800,
          notes: '=tehlikeli',
          createdAt: '2026-12-20T10:00:00.000Z',
          items: [
            {
              id: 'di1',
              projectId: 'proj-1',
              projectNameSnapshot: 'Masa Organizeri',
              quantity: 5,
              shelfPrice: 700,
              commissionPct: 20,
              agreedUnitPrice: 560,
              unitCogsSnapshot: 320,
            },
          ],
        },
      ],
      'TRY',
    );
    expect(deliveriesCsv.startsWith('\uFEFF')).toBe(true);
    expect(deliveriesCsv).toContain('"\'=tehlikeli"');
    expect(deliveriesCsv).toContain('Masa Organizeri');

    const pnlCsv = buildPnlCsv(
      {
        range: '30d',
        directPrintRevenue: 2000,
        partnerRevenue: 1500,
        totalRevenue: 3500,
        productionCogs: 1200,
        failureWasteLoss: 150,
        netProfit: 2150,
        netMarginPct: 61.4,
        totalCollectedCash: 1000,
        totalPendingReceivable: 500,
        inventoryAssetValue: 3000,
        completedJobCount: 4,
        failedJobCount: 1,
        failureRatePct: 20,
        topProjects: [],
        topPartners: [],
      },
      'TRY',
    );
    expect(pnlCsv.startsWith('\uFEFF')).toBe(true);
    expect(pnlCsv).toContain('Başarısız Baskı Fire Zararı');
    expect(pnlCsv).toContain('2150');
  });
});
