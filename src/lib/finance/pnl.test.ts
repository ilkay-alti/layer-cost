import { describe, expect, it } from 'vitest';
import { computeFinancialPnl } from './pnl';
import { createDemoSeed } from '@/lib/repository/demo-seed';
import { computePartnerSummary } from '@/lib/services/production-partner-service';

describe('Finansal Kâr-Zarar (P&L) ve Nakit Akışı motoru', () => {
  it('gelir, üretim COGS, başarısız baskı fire zararı ve net kârı doğru hesaplar', () => {
    const seed = createDemoSeed();
    const partners = seed.partners.map((p) => {
      const deliveries = seed.partnerDeliveries.filter((d) => d.partnerId === p.id);
      const sales = seed.partnerSales.filter((s) => s.partnerId === p.id);
      const payments = seed.partnerPayments.filter((pay) => pay.partnerId === p.id);
      const stocks = seed.partnerStocks.filter((st) => st.partnerId === p.id);
      return {
        ...p,
        summary: computePartnerSummary(deliveries, sales, payments, stocks),
      };
    });

    const pnl = computeFinancialPnl({
      range: 'all',
      jobs: seed.jobs,
      projects: seed.projects,
      partners,
      deliveries: seed.partnerDeliveries,
      partnerSales: seed.partnerSales,
      partnerPayments: seed.partnerPayments,
      spools: seed.spools,
    });

    // Gelirler:
    // Completed jobs salePrice (829.9 + 970 + 829.9 = 2629.8)
    // + Consignment partner sales (1920 + 440 = 2360)
    // + Delivered wholesale deliveries (2400)
    expect(pnl.directPrintRevenue).toBeCloseTo(2629.8, 1);
    expect(pnl.partnerRevenue).toBeCloseTo(4760, 1);
    expect(pnl.totalRevenue).toBeCloseTo(7389.8, 1);

    // Fire zararı: job-2 FAILED realizedCogs = 96.8
    expect(pnl.failureWasteLoss).toBeCloseTo(96.8, 1);
    expect(pnl.failedJobCount).toBe(1);
    expect(pnl.completedJobCount).toBe(3);

    // Net Kâr = Toplam Gelir - Üretim COGS - Fire Zararı
    expect(pnl.netProfit).toBeCloseTo(
      pnl.totalRevenue - pnl.productionCogs - pnl.failureWasteLoss,
      2,
    );

    // Tahsilat & Alacak
    expect(pnl.totalCollectedCash).toBeCloseTo(2400, 1); // 1000 + 1400
    expect(pnl.totalPendingReceivable).toBeCloseTo(2360, 1); // 4760 - 2400

    // En kârlı parçalar ve bayiler sıralanmış olmalı
    expect(pnl.topProjects.length).toBeGreaterThan(0);
    expect(pnl.topPartners.length).toBeGreaterThan(0);
    expect(pnl.topPartners[0]!.revenue).toBeGreaterThanOrEqual(
      pnl.topPartners[pnl.topPartners.length - 1]!.revenue,
    );
  });

  it('tarih aralığı filtresi (7d) eski kayıtları hariç tutar', () => {
    const seed = createDemoSeed();
    const partners = seed.partners.map((p) => ({
      ...p,
      summary: computePartnerSummary([], [], [], []),
    }));

    const allPnl = computeFinancialPnl({
      range: 'all',
      jobs: seed.jobs,
      projects: seed.projects,
      partners,
      deliveries: seed.partnerDeliveries,
      partnerSales: seed.partnerSales,
      partnerPayments: seed.partnerPayments,
      spools: seed.spools,
    });

    const sevenDayPnl = computeFinancialPnl({
      range: '7d',
      jobs: seed.jobs,
      projects: seed.projects,
      partners,
      deliveries: seed.partnerDeliveries,
      partnerSales: seed.partnerSales,
      partnerPayments: seed.partnerPayments,
      spools: seed.spools,
    });

    // job-4 (9 gün önce) 7d filtresinde hariç kalmalı
    expect(sevenDayPnl.completedJobCount).toBeLessThan(allPnl.completedJobCount);
    expect(sevenDayPnl.directPrintRevenue).toBeLessThan(allPnl.directPrintRevenue);
  });
});
