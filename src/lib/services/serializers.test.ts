import { describe, expect, it } from 'vitest';
import {
  serializeJob,
  serializePartnerDelivery,
  serializePartnerPayment,
  serializePartnerSale,
  serializePartnerStock,
  serializePartnerWithSummary,
  serializePrinter,
  serializeProject,
  serializeProductStockTx,
  serializeSettings,
  serializeSpool,
  serializeSupply,
  serializeTransaction,
} from './serializers';

/** Prisma Decimal uyumlu sahte nesne */
function dec(value: number) {
  return {
    toString: () => String(value),
    valueOf: () => value,
  } as unknown as never;
}

describe('Prisma DTO Serileştiricileri (serializers.ts)', () => {
  const fixedDate = new Date('2026-06-15T12:00:00.000Z');

  it('serializeSettings ve serializeSupply Decimal alanları güvenle sayıya çevirir', () => {
    const settings = serializeSettings({
      id: 'st-1',
      userId: 'u-1',
      currency: 'TRY',
      electricityRatePerKwh: dec(3.45),
      hourlyLaborRate: dec(275.5),
      defaultFailureRatePct: dec(10),
      defaultProfitMarginPct: dec(40),
      defaultMarketplaceFeePct: dec(15),
      defaultVatPct: dec(20),
      marketplaceFeeOnGross: true,
      lowStockThresholdGrams: 150,
      catalogEnabled: false,
      catalogSlug: null,
      catalogTitle: null,
      catalogSubtitle: null,
      catalogWhatsapp: null,
      catalogShowPrices: true,
      catalogShowStockBadge: true,
      updatedAt: fixedDate,
    });
    expect(settings.electricityRatePerKwh).toBe(3.45);
    expect(settings.hourlyLaborRate).toBe(275.5);

    const supply = serializeSupply({
      id: 'sup-1',
      userId: 'u-1',
      name: 'M3 Insert',
      category: 'HARDWARE',
      unitCost: dec(1.75),
      unitLabel: 'adet',
      supplierUrl: null,
      createdAt: fixedDate,
      updatedAt: fixedDate,
    });
    expect(supply.unitCost).toBe(1.75);
  });

  it('serializePrinter AMS ünitelerini ve slotlarını artan sıraya dizer', () => {
    const printer = serializePrinter({
      id: 'pr-1',
      userId: 'u-1',
      name: 'X1C',
      brand: 'Bambu Lab',
      modelId: 'BL-P001',
      nozzleDiameterMm: dec(0.4),
      powerWatts: 130,
      purchasePrice: dec(65000),
      lifespanHours: 3000,
      maintenancePerHour: dec(6.5),
      isDefault: true,
      createdAt: fixedDate,
      updatedAt: fixedDate,
      amsUnits: [
        {
          id: 'u-2',
          printerId: 'pr-1',
          type: 'AMS',
          unitIndex: 1,
          name: 'AMS 1',
          slotCount: 4,
          slots: [
            { id: 's-3', amsUnitId: 'u-2', slotIndex: 3, spoolId: null },
            { id: 's-1', amsUnitId: 'u-2', slotIndex: 1, spoolId: 'sp-1' },
            { id: 's-2', amsUnitId: 'u-2', slotIndex: 2, spoolId: null },
          ],
        },
        {
          id: 'u-0',
          printerId: 'pr-1',
          type: 'EXTERNAL',
          unitIndex: 0,
          name: 'Harici',
          slotCount: 1,
          slots: [{ id: 's-ext', amsUnitId: 'u-0', slotIndex: 1, spoolId: null }],
        },
      ],
    });

    expect(printer.amsUnits.map((u) => u.unitIndex)).toEqual([0, 1]);
    expect(printer.amsUnits[1]!.slots.map((s) => s.slotIndex)).toEqual([1, 2, 3]);
    expect(printer.purchasePrice).toBe(65000);
    expect(printer.nozzleDiameterMm).toBe(0.4);
  });

  it('spool, transaction, project, job ve productStockTx ISO tarihlerini ve sayısal alanları doğru serileştirir', () => {
    const spool = serializeSpool({
      id: 'sp-1',
      userId: 'u-1',
      qrToken: 'LC-1',
      brand: 'eSUN',
      name: 'PLA+',
      material: 'PLA',
      subtype: 'PLA+',
      colorHex: '#111111',
      colorName: 'Siyah',
      diameterMm: dec(1.75),
      initialWeightGrams: 1000,
      remainingGrams: 800,
      tareWeightGrams: 220,
      purchasePrice: dec(650),
      lowStockThresholdGrams: 150,
      status: 'ACTIVE',
      notes: null,
      createdAt: fixedDate,
      updatedAt: fixedDate,
    });
    expect(spool.diameterMm).toBe(1.75);
    expect(spool.createdAt).toBe('2026-06-15T12:00:00.000Z');

    const tx = serializeTransaction({
      id: 'tx-1',
      userId: 'u-1',
      spoolId: 'sp-1',
      printJobId: null,
      reversedTransactionId: null,
      type: 'QR_QUICK_DEDUCT',
      deltaGrams: -50,
      balanceAfterGrams: 750,
      note: 'Hızlı düşüm',
      createdAt: fixedDate,
    });
    expect(tx.deltaGrams).toBe(-50);

    const proj = serializeProject({
      id: 'proj-1',
      userId: 'u-1',
      printerId: 'pr-1',
      groupId: null,
      qrToken: 'LC-PART-1',
      sku: 'SKU-1',
      warehouseStockQty: 4,
      minStockQty: 2,
      name: 'Stand',
      description: null,
      tags: ['kahve'],
      isCatalogVisible: true,
      catalogPrice: null,
      catalogDescription: null,
      sourceFileName: 'a.3mf',
      sourceFileType: 'THREE_MF',
      selectedPlateIndex: 1,
      plateCount: 1,
      plateName: 'P1',
      slicerPrinterModelId: 'BL-P001',
      nozzleDiameterMm: dec(0.4),
      thumbnailDataUrl: null,
      printTimeSeconds: 3600,
      totalWeightGrams: dec(85.5),
      flushWeightGrams: dec(12.5),
      failureRatePct: dec(10),
      laborMinutes: 15,
      hourlyLaborRate: dec(250),
      electricityRatePerKwh: dec(3.5),
      targetProfitMarginPct: dec(40),
      marketplaceFeePct: dec(15),
      vatPct: dec(20),
      marketplaceFeeOnGross: true,
      calculatedCogs: dec(150.25),
      suggestedRetailPrice: dec(410.5),
      estimatedNetProfit: dec(140.75),
      createdAt: fixedDate,
      updatedAt: fixedDate,
      filaments: [
        {
          id: 'pf-1',
          projectId: 'proj-1',
          spoolId: 'sp-1',
          slotIndex: 1,
          material: 'PLA',
          colorHex: '#111111',
          modelGrams: dec(73),
          flushGrams: dec(12.5),
          fallbackPricePerKg: dec(650),
        },
      ],
      bomItems: [
        {
          id: 'pb-1',
          projectId: 'proj-1',
          supplyItemId: null,
          name: 'Mıknatıs',
          category: 'HARDWARE',
          quantity: dec(4),
          unitCost: dec(4.5),
        },
      ],
    });
    expect(proj.calculatedCogs).toBe(150.25);
    expect(proj.filaments[0]!.modelGrams).toBe(73);
    expect(proj.bomItems[0]!.unitCost).toBe(4.5);

    const job = serializeJob({
      id: 'j-1',
      userId: 'u-1',
      projectId: 'proj-1',
      printerId: 'pr-1',
      title: 'Stand #1',
      status: 'COMPLETED',
      quantity: 2,
      failureCompletionPct: null,
      actualPrintTimeSeconds: 7200,
      totalDeductedGrams: 171,
      realizedCogs: dec(300.5),
      salePrice: dec(821),
      stockDeducted: true,
      productStockAdded: 2,
      revertedAt: null,
      notes: null,
      startedAt: fixedDate,
      completedAt: fixedDate,
      createdAt: fixedDate,
      updatedAt: fixedDate,
      spoolUsages: [
        {
          id: 'u-1',
          printJobId: 'j-1',
          spoolId: 'sp-1',
          spoolNameSnapshot: 'PLA+',
          plannedGrams: 171,
          deductedGrams: 171,
          unitCostPerGram: dec(0.65),
        },
      ],
    });
    expect(job.realizedCogs).toBe(300.5);
    expect(job.salePrice).toBe(821);
    expect(job.spoolUsages[0]!.unitCostPerGram).toBe(0.65);

    const ptx = serializeProductStockTx({
      id: 'ptx-1',
      userId: 'u-1',
      projectId: 'proj-1',
      printJobId: 'j-1',
      partnerId: null,
      type: 'DIRECT_SALE',
      deltaQty: -1,
      balanceAfterQty: 3,
      unitPrice: dec(410.5),
      note: 'Satış',
      createdAt: fixedDate,
    });
    expect(ptx.unitPrice).toBe(410.5);
  });

  it('partner delivery, sale, payment, stock ve partnerWithSummary cari özetini doğru hesaplar', () => {
    const delivery = serializePartnerDelivery({
      id: 'del-1',
      userId: 'u-1',
      partnerId: 'part-1',
      status: 'DELIVERED',
      deliveryDate: fixedDate,
      dispatchedAt: fixedDate,
      deliveredAt: fixedDate,
      trackingCode: 'YK-123',
      recipientName: 'Ali',
      billingMode: 'CONSIGNMENT',
      totalAgreedAmount: dec(1200),
      notes: null,
      createdAt: fixedDate,
      partner: { name: 'Moda Dükkan' },
      items: [
        {
          id: 'di-1',
          deliveryId: 'del-1',
          projectId: 'proj-1',
          projectNameSnapshot: 'Stand',
          quantity: 2,
          shelfPrice: dec(750),
          commissionPct: dec(20),
          agreedUnitPrice: dec(600),
          unitCogsSnapshot: dec(200),
        },
      ],
    });
    expect(delivery.partnerName).toBe('Moda Dükkan');
    expect(delivery.items[0]!.agreedUnitPrice).toBe(600);

    const sale = serializePartnerSale({
      id: 'sale-1',
      userId: 'u-1',
      partnerId: 'part-1',
      projectId: 'proj-1',
      projectNameSnapshot: 'Stand',
      quantity: 1,
      agreedUnitPrice: dec(600),
      unitCogsSnapshot: dec(200),
      totalReceivable: dec(600),
      estimatedProfit: dec(400),
      soldAt: fixedDate,
      note: null,
      createdAt: fixedDate,
    });
    expect(sale.totalReceivable).toBe(600);

    const payment = serializePartnerPayment({
      id: 'pay-1',
      userId: 'u-1',
      partnerId: 'part-1',
      amount: dec(250),
      method: 'CASH',
      paidAt: fixedDate,
      note: null,
      createdAt: fixedDate,
    });
    expect(payment.amount).toBe(250);

    const stock = serializePartnerStock({
      id: 'pst-1',
      userId: 'u-1',
      partnerId: 'part-1',
      projectId: 'proj-1',
      quantity: 1,
      deliveredTotalQty: 2,
      soldTotalQty: 1,
      returnedTotalQty: 0,
      lastAgreedUnitPrice: dec(600),
      lastUnitCogs: dec(200),
      updatedAt: fixedDate,
      project: { name: 'Stand' },
    });
    expect(stock.projectName).toBe('Stand');

    const partner = serializePartnerWithSummary({
      id: 'part-1',
      userId: 'u-1',
      name: 'Moda Dükkan',
      type: 'CONSIGNMENT',
      contactName: 'Ali',
      phone: null,
      location: 'İstanbul',
      defaultCommissionPct: dec(20),
      notes: null,
      isActive: true,
      createdAt: fixedDate,
      updatedAt: fixedDate,
      deliveries: [
        {
          id: 'del-1',
          userId: 'u-1',
          partnerId: 'part-1',
          status: 'DELIVERED',
          deliveryDate: fixedDate,
          dispatchedAt: fixedDate,
          deliveredAt: fixedDate,
          trackingCode: null,
          recipientName: null,
          billingMode: 'CONSIGNMENT',
          totalAgreedAmount: dec(1200),
          notes: null,
          createdAt: fixedDate,
        },
      ],
      sales: [
        {
          id: 'sale-1',
          userId: 'u-1',
          partnerId: 'part-1',
          projectId: 'proj-1',
          projectNameSnapshot: 'Stand',
          quantity: 1,
          agreedUnitPrice: dec(600),
          unitCogsSnapshot: dec(200),
          totalReceivable: dec(600),
          estimatedProfit: dec(400),
          soldAt: fixedDate,
          note: null,
          createdAt: fixedDate,
        },
      ],
      payments: [
        {
          id: 'pay-1',
          userId: 'u-1',
          partnerId: 'part-1',
          amount: dec(250),
          method: 'CASH',
          paidAt: fixedDate,
          note: null,
          createdAt: fixedDate,
        },
      ],
      stocks: [
        {
          id: 'pst-1',
          userId: 'u-1',
          partnerId: 'part-1',
          projectId: 'proj-1',
          quantity: 1,
          deliveredTotalQty: 2,
          soldTotalQty: 1,
          returnedTotalQty: 0,
          lastAgreedUnitPrice: dec(600),
          lastUnitCogs: dec(200),
          updatedAt: fixedDate,
        },
      ],
    });
    expect(partner.summary.totalReceivable).toBe(600);
    expect(partner.summary.totalCollected).toBe(250);
    expect(partner.summary.pendingReceivable).toBe(350);
    expect(partner.summary.currentStockQty).toBe(1);
  });
});
