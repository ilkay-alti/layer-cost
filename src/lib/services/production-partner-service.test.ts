import { describe, expect, it } from 'vitest';
import {
  adjustProductStock,
  computeAgreedUnitPrice,
  computePartnerSummary,
  deliverToPartner,
  recordPartnerPayment,
  recordPartnerSale,
  returnFromPartner,
  transitionPrintJob,
  type ProductionPartnerDbClient,
} from './production-partner-service';
import { ServiceError } from './inventory-service';

function createStatefulFakeDb() {
  let seq = 1;
  const projects = [
    {
      id: 'proj-a',
      userId: 'user-a',
      name: 'Masa Organizeri',
      warehouseStockQty: 10,
      calculatedCogs: 300,
    },
    {
      id: 'proj-b',
      userId: 'user-b',
      name: 'Başka Kullanıcı Parçası',
      warehouseStockQty: 5,
      calculatedCogs: 200,
    },
  ];
  const spools = [
    {
      id: 'sp-a',
      userId: 'user-a',
      qrToken: 'qr-a',
      name: 'PLA Kömür',
      initialWeightGrams: 1000,
      remainingGrams: 500,
      tareWeightGrams: 200,
      lowStockThresholdGrams: 150,
      status: 'ACTIVE' as 'ACTIVE' | 'LOW' | 'EMPTY' | 'ARCHIVED',
    },
  ];
  const jobs = [
    {
      id: 'job-q',
      userId: 'user-a',
      projectId: 'proj-a',
      title: 'Organizer #20',
      status: 'QUEUED' as 'QUEUED' | 'PRINTING' | 'COMPLETED' | 'FAILED' | 'CANCELLED',
      quantity: 2,
      failureCompletionPct: null as number | null,
      actualPrintTimeSeconds: 7200,
      totalDeductedGrams: 0,
      realizedCogs: 600,
      stockDeducted: false,
      productStockAdded: 0,
      revertedAt: null as Date | null,
      usages: [
        {
          id: 'u-1',
          spoolId: 'sp-a',
          spoolNameSnapshot: 'PLA Kömür',
          plannedGrams: 200,
          deductedGrams: 0,
          unitCostPerGram: 0.7,
        },
      ],
    },
  ];
  const partners = [
    {
      id: 'prt-cons',
      userId: 'user-a',
      name: 'Kadıköy Kafe',
      type: 'CONSIGNMENT' as 'CONSIGNMENT' | 'WHOLESALE' | 'ONLINE',
      defaultCommissionPct: 20,
    },
    {
      id: 'prt-whole',
      userId: 'user-a',
      name: 'İzmir Toptan',
      type: 'WHOLESALE' as 'CONSIGNMENT' | 'WHOLESALE' | 'ONLINE',
      defaultCommissionPct: 0,
    },
  ];
  const partnerStocks: Array<{
    id: string;
    userId: string;
    partnerId: string;
    projectId: string;
    quantity: number;
    deliveredTotalQty: number;
    soldTotalQty: number;
    returnedTotalQty: number;
    lastAgreedUnitPrice: number;
    lastUnitCogs: number;
  }> = [];
  const deliveries: Array<{
    id: string;
    userId: string;
    partnerId: string;
    billingMode: 'CONSIGNMENT' | 'WHOLESALE' | 'ONLINE';
    totalAgreedAmount: number;
  }> = [];
  const sales: Array<{
    id: string;
    userId: string;
    partnerId: string;
    projectId: string;
    quantity: number;
    agreedUnitPrice: number;
    unitCogsSnapshot: number;
    totalReceivable: number;
    estimatedProfit: number;
  }> = [];
  const payments: Array<{
    id: string;
    userId: string;
    partnerId: string;
    amount: number;
  }> = [];
  const productTxs: Array<{
    projectId: string;
    type: string;
    deltaQty: number;
    balanceAfterQty: number;
  }> = [];

  const db: ProductionPartnerDbClient = {
    async getLowStockThreshold() {
      return 150;
    },
    async findSpoolById(id) {
      return spools.find((s) => s.id === id) ?? null;
    },
    async updateSpool(id, data) {
      const target = spools.find((s) => s.id === id)!;
      Object.assign(target, data);
      return { ...target };
    },
    async createSpoolTransaction() {
      // Hareket kaydı oluştuğunu simüle eder
    },
    async findProjectById(id) {
      return projects.find((p) => p.id === id) ?? null;
    },
    async updateProjectStock(id, warehouseStockQty) {
      const target = projects.find((p) => p.id === id)!;
      target.warehouseStockQty = warehouseStockQty;
      return { ...target };
    },
    async createProductStockTransaction(data) {
      const created = {
        id: `ptx-${seq++}`,
        projectId: data.projectId,
        type: data.type,
        deltaQty: data.deltaQty,
        balanceAfterQty: data.balanceAfterQty,
      };
      productTxs.push(created);
      return created;
    },
    async findJobWithUsages(id) {
      const job = jobs.find((j) => j.id === id);
      return job ? structuredClone(job) : null;
    },
    async updateJobTransition(id, data) {
      const target = jobs.find((j) => j.id === id)!;
      Object.assign(target, {
        status: data.status,
        failureCompletionPct: data.failureCompletionPct ?? target.failureCompletionPct,
        totalDeductedGrams: data.totalDeductedGrams ?? target.totalDeductedGrams,
        realizedCogs: data.realizedCogs ?? target.realizedCogs,
        stockDeducted: data.stockDeducted ?? target.stockDeducted,
        productStockAdded: data.productStockAdded ?? target.productStockAdded,
      });
      if (data.usageUpdates) {
        for (const u of data.usageUpdates) {
          const existing = target.usages.find((x) => x.id === u.id);
          if (existing) existing.deductedGrams = u.deductedGrams;
        }
      }
      return structuredClone(target);
    },
    async findPartnerById(id) {
      return partners.find((p) => p.id === id) ?? null;
    },
    async findPartnerStock(partnerId, projectId) {
      return (
        partnerStocks.find((s) => s.partnerId === partnerId && s.projectId === projectId) ??
        null
      );
    },
    async upsertPartnerStock(data) {
      const existing = partnerStocks.find(
        (s) => s.partnerId === data.partnerId && s.projectId === data.projectId,
      );
      if (existing) {
        existing.quantity += data.quantityDelta;
        existing.deliveredTotalQty += data.deliveredDelta;
        existing.soldTotalQty += data.soldDelta;
        existing.returnedTotalQty += data.returnedDelta;
        existing.lastAgreedUnitPrice = data.lastAgreedUnitPrice;
        existing.lastUnitCogs = data.lastUnitCogs;
        return { ...existing };
      }
      const created = {
        id: `ps-${seq++}`,
        userId: data.userId,
        partnerId: data.partnerId,
        projectId: data.projectId,
        quantity: data.quantityDelta,
        deliveredTotalQty: data.deliveredDelta,
        soldTotalQty: data.soldDelta,
        returnedTotalQty: data.returnedDelta,
        lastAgreedUnitPrice: data.lastAgreedUnitPrice,
        lastUnitCogs: data.lastUnitCogs,
      };
      partnerStocks.push(created);
      return { ...created };
    },
    async createDelivery(data) {
      const created = {
        id: `del-${seq++}`,
        userId: data.userId,
        partnerId: data.partnerId,
        billingMode: data.billingMode,
        totalAgreedAmount: data.totalAgreedAmount,
      };
      deliveries.push(created);
      return created;
    },
    async createSale(data) {
      const created = {
        id: `sale-${seq++}`,
        ...data,
      };
      sales.push(created);
      return created;
    },
    async createPayment(data) {
      const created = {
        id: `pay-${seq++}`,
        userId: data.userId,
        partnerId: data.partnerId,
        amount: data.amount,
      };
      payments.push(created);
      return created;
    },
  };

  return {
    db,
    projects,
    spools,
    jobs,
    partners,
    partnerStocks,
    deliveries,
    sales,
    payments,
    productTxs,
  };
}

describe('production-partner-service (QR ilerletme, mamul stok & konsinye muhasebesi)', () => {
  it('QUEUED -> PRINTING -> COMPLETED geçişinde tam filament düşer, mamul stoğu artırır ve tekrar geçişi reddeder', async () => {
    const { db, projects, spools } = createStatefulFakeDb();

    // IDOR kontrolü
    await expect(
      transitionPrintJob(db, 'user-b', 'job-q', { nextStatus: 'PRINTING' }),
    ).rejects.toThrow(ServiceError);

    // QUEUED -> PRINTING (stoklar henüz değişmez)
    const printing = await transitionPrintJob(db, 'user-a', 'job-q', {
      nextStatus: 'PRINTING',
    });
    expect(printing.status).toBe('PRINTING');
    expect(spools[0]!.remainingGrams).toBe(500);
    expect(projects[0]!.warehouseStockQty).toBe(10);

    // PRINTING -> COMPLETED (200g filament düşer, +2 adet mamul stoğa eklenir)
    const completed = await transitionPrintJob(db, 'user-a', 'job-q', {
      nextStatus: 'COMPLETED',
    });
    expect(completed.status).toBe('COMPLETED');
    expect(completed.totalDeductedGrams).toBe(200);
    expect(completed.productStockAdded).toBe(2);
    expect(spools[0]!.remainingGrams).toBe(300);
    expect(projects[0]!.warehouseStockQty).toBe(12);

    // Tamamlanan baskı tekrar değiştirilemez
    await expect(
      transitionPrintJob(db, 'user-a', 'job-q', {
        nextStatus: 'FAILED',
        failureCompletionPct: 50,
      }),
    ).rejects.toThrow(/zaten sonlandı/i);
  });

  it('PRINTING -> FAILED (%40) geçişinde kısmi filament düşer ancak mamul stoğu artırmaz', async () => {
    const { db, projects, spools } = createStatefulFakeDb();
    await transitionPrintJob(db, 'user-a', 'job-q', { nextStatus: 'PRINTING' });

    const failed = await transitionPrintJob(db, 'user-a', 'job-q', {
      nextStatus: 'FAILED',
      failureCompletionPct: 40,
    });
    expect(failed.status).toBe('FAILED');
    expect(failed.totalDeductedGrams).toBe(80); // 200 * 0.40
    expect(failed.productStockAdded).toBe(0);
    expect(spools[0]!.remainingGrams).toBe(420);
    expect(projects[0]!.warehouseStockQty).toBe(10);
  });

  it('konsinye teslimat -> satış bildirimi -> iade -> tahsilat muhasebe döngüsünü eksiksiz korur', async () => {
    const { db, projects, partnerStocks, deliveries, sales, payments } = createStatefulFakeDb();

    // Raf fiyatı 700 TL, %20 komisyon => anlaşmalı birim fiyat 560 TL
    expect(computeAgreedUnitPrice(700, 20)).toBeCloseTo(560, 2);

    // Atölyede 10 adet var; 12 adet teslim etmeye çalışırsa reddeder
    await expect(
      deliverToPartner(db, 'user-a', 'prt-cons', {
        items: [{ projectId: 'proj-a', quantity: 12, agreedUnitPrice: 560, commissionPct: 20 }],
      }),
    ).rejects.toThrow(/yetersiz/i);

    // 6 adet konsinye teslimat (atölye 10 -> 4, bayi 0 -> 6, alacak hâlâ 0!)
    await deliverToPartner(db, 'user-a', 'prt-cons', {
      billingMode: 'CONSIGNMENT',
      items: [
        {
          projectId: 'proj-a',
          quantity: 6,
          shelfPrice: 700,
          commissionPct: 20,
          agreedUnitPrice: 560,
        },
      ],
    });
    expect(projects[0]!.warehouseStockQty).toBe(4);
    expect(partnerStocks[0]!.quantity).toBe(6);

    const summaryBeforeSale = computePartnerSummary(deliveries, sales, payments, partnerStocks);
    expect(summaryBeforeSale.totalReceivable).toBe(0);
    expect(summaryBeforeSale.pendingReceivable).toBe(0);
    expect(summaryBeforeSale.currentStockQty).toBe(6);
    expect(summaryBeforeSale.consignmentStockValue).toBe(6 * 560);

    // Bayi 4 adet sattı -> bayi stoğu 2, bekleyen alacak 4 * 560 = 2240 TL, kâr 4 * (560-300) = 1040 TL
    await recordPartnerSale(db, 'user-a', 'prt-cons', {
      projectId: 'proj-a',
      quantity: 4,
      agreedUnitPrice: 560,
    });
    expect(partnerStocks[0]!.quantity).toBe(2);

    // Bayide 2 adet kaldı; 3 adet satış bildirmeye çalışırsa reddeder
    await expect(
      recordPartnerSale(db, 'user-a', 'prt-cons', {
        projectId: 'proj-a',
        quantity: 3,
        agreedUnitPrice: 560,
      }),
    ).rejects.toThrow(/stok/i);

    // Bayiden 1 adet iade geldi -> bayi stoğu 1, atölye 4 -> 5
    await returnFromPartner(db, 'user-a', 'prt-cons', { projectId: 'proj-a', quantity: 1 });
    expect(partnerStocks[0]!.quantity).toBe(1);
    expect(projects[0]!.warehouseStockQty).toBe(5);

    // 1500 TL tahsilat -> bekleyen alacak 2240 - 1500 = 740 TL
    await recordPartnerPayment(db, 'user-a', 'prt-cons', {
      amount: 1500,
      method: 'BANK_TRANSFER',
    });

    const finalSummary = computePartnerSummary(deliveries, sales, payments, partnerStocks);
    expect(finalSummary.currentStockQty).toBe(1);
    expect(finalSummary.totalReceivable).toBe(2240);
    expect(finalSummary.totalCollected).toBe(1500);
    expect(finalSummary.pendingReceivable).toBe(740);
    expect(finalSummary.estimatedProfit).toBe(1040);
  });

  it('toptan (WHOLESALE) teslimatta alacak teslimat anında doğar ve mamul stok negatife düşemez', async () => {
    const { db, projects, partnerStocks, deliveries, sales, payments } = createStatefulFakeDb();

    await deliverToPartner(db, 'user-a', 'prt-whole', {
      billingMode: 'WHOLESALE',
      items: [{ projectId: 'proj-a', quantity: 3, agreedUnitPrice: 500, commissionPct: 0 }],
    });

    expect(projects[0]!.warehouseStockQty).toBe(7);
    const summary = computePartnerSummary(deliveries, sales, payments, partnerStocks);
    expect(summary.totalReceivable).toBe(1500);
    expect(summary.pendingReceivable).toBe(1500);
    expect(summary.currentStockQty).toBe(0);

    // Mamul stok 7'den -10 düşülmeye çalışılırsa reddedilir
    await expect(
      adjustProductStock(db, 'user-a', 'proj-a', { type: 'DIRECT_SALE', deltaQty: -10 }),
    ).rejects.toThrow(/yetersiz/i);
  });
});
