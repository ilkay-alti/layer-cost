import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password';

const prisma = new PrismaClient();

async function main() {
  const demoEmail = 'demo@layercost.app';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    process.stdout.write(`Demo kullanıcısı (${demoEmail}) zaten mevcut; seed atlandı.\n`);
    return;
  }

  const passwordHash = await hashPassword('demo1234');
  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

  const user = await prisma.user.create({
    data: {
      name: 'Demo 3D Atölye',
      email: demoEmail,
      emailVerified: new Date(),
      passwordHash,
      settings: {
        create: {
          currency: 'TRY',
          electricityRatePerKwh: 3.5,
          hourlyLaborRate: 250,
          defaultFailureRatePct: 10,
          defaultProfitMarginPct: 40,
          defaultMarketplaceFeePct: 15,
          defaultVatPct: 20,
          marketplaceFeeOnGross: true,
          lowStockThresholdGrams: 150,
        },
      },
    },
  });

  const x1c = await prisma.printer.create({
    data: {
      userId: user.id,
      name: 'Bambu Lab X1 Carbon',
      brand: 'Bambu Lab',
      modelId: 'BL-P001',
      nozzleDiameterMm: 0.4,
      powerWatts: 130,
      purchasePrice: 68000,
      lifespanHours: 3000,
      maintenancePerHour: 6,
      isDefault: true,
      amsUnits: {
        create: [
          {
            type: 'EXTERNAL',
            unitIndex: 0,
            name: 'Harici Makara',
            slotCount: 1,
            slots: { create: [{ slotIndex: 1 }] },
          },
          {
            type: 'AMS',
            unitIndex: 1,
            name: 'AMS 1',
            slotCount: 4,
            slots: {
              create: [{ slotIndex: 1 }, { slotIndex: 2 }, { slotIndex: 3 }, { slotIndex: 4 }],
            },
          },
        ],
      },
    },
    include: { amsUnits: { include: { slots: true } } },
  });

  const spools = await Promise.all([
    prisma.spool.create({
      data: {
        userId: user.id,
        qrToken: 'LC-PLA-KOMUR-01',
        brand: 'Bambu Lab',
        name: 'PLA Matte Kömür',
        material: 'PLA',
        subtype: 'Matte',
        colorHex: '#27272A',
        colorName: 'Kömür Siyah',
        initialWeightGrams: 1000,
        remainingGrams: 740,
        tareWeightGrams: 250,
        purchasePrice: 780,
        status: 'ACTIVE',
      },
    }),
    prisma.spool.create({
      data: {
        userId: user.id,
        qrToken: 'LC-PLA-AMBER-02',
        brand: 'eSUN',
        name: 'PLA+ Amber Turuncu',
        material: 'PLA',
        subtype: 'PLA+',
        colorHex: '#F59E0B',
        colorName: 'Amber',
        initialWeightGrams: 1000,
        remainingGrams: 115,
        tareWeightGrams: 230,
        purchasePrice: 640,
        status: 'LOW',
      },
    }),
    prisma.spool.create({
      data: {
        userId: user.id,
        qrToken: 'LC-PETG-GRI-03',
        brand: 'Porima',
        name: 'PETG Antrasit Gri',
        material: 'PETG',
        colorHex: '#64748B',
        colorName: 'Antrasit',
        initialWeightGrams: 1000,
        remainingGrams: 890,
        tareWeightGrams: 210,
        purchasePrice: 690,
        status: 'ACTIVE',
      },
    }),
  ]);

  const ams1 = x1c.amsUnits.find((u) => u.type === 'AMS');
  if (ams1) {
    for (let i = 0; i < Math.min(3, ams1.slots.length); i++) {
      const slot = ams1.slots[i];
      const spool = spools[i];
      if (slot && spool) {
        await prisma.amsSlot.update({
          where: { id: slot.id },
          data: { spoolId: spool.id },
        });
      }
    }
  }

  const [magnetSupply, boxSupply] = await Promise.all([
    prisma.supplyItem.create({
      data: {
        userId: user.id,
        name: '6x3 mm Neodimyum Mıknatıs',
        category: 'HARDWARE',
        unitCost: 4.5,
        unitLabel: 'adet',
      },
    }),
    prisma.supplyItem.create({
      data: {
        userId: user.id,
        name: 'Kraft Kargo Kutusu (18x14x8 cm)',
        category: 'PACKAGING',
        unitCost: 14,
        unitLabel: 'adet',
      },
    }),
  ]);

  const organizer = await prisma.project.create({
    data: {
      userId: user.id,
      printerId: x1c.id,
      qrToken: 'LC-PART-ORG-01',
      sku: 'LC-ORG-01',
      warehouseStockQty: 8,
      minStockQty: 4,
      name: 'Çok Renkli Masa Organizeri',
      description: 'AMS çok renkli masaüstü modüler düzenleyici.',
      sourceFileName: 'ornek-cok-renkli.3mf',
      sourceFileType: 'THREE_MF',
      selectedPlateIndex: 1,
      plateCount: 2,
      plateName: 'Ana Gövde + Bölme',
      slicerPrinterModelId: 'BL-P001',
      nozzleDiameterMm: 0.4,
      printTimeSeconds: 14400,
      totalWeightGrams: 145,
      flushWeightGrams: 22,
      failureRatePct: 10,
      laborMinutes: 15,
      hourlyLaborRate: 250,
      electricityRatePerKwh: 3.5,
      targetProfitMarginPct: 40,
      marketplaceFeePct: 15,
      vatPct: 20,
      marketplaceFeeOnGross: true,
      calculatedCogs: 265,
      suggestedRetailPrice: 749,
      estimatedNetProfit: 249,
      filaments: {
        create: [
          {
            spoolId: spools[0]!.id,
            slotIndex: 1,
            material: 'PLA',
            colorHex: '#27272A',
            modelGrams: 97,
            flushGrams: 12,
            fallbackPricePerKg: 780,
          },
          {
            spoolId: spools[1]!.id,
            slotIndex: 2,
            material: 'PLA',
            colorHex: '#F59E0B',
            modelGrams: 48,
            flushGrams: 10,
            fallbackPricePerKg: 640,
          },
        ],
      },
      bomItems: {
        create: [
          {
            supplyItemId: magnetSupply.id,
            name: magnetSupply.name,
            category: 'HARDWARE',
            quantity: 4,
            unitCost: 4.5,
          },
          {
            supplyItemId: boxSupply.id,
            name: boxSupply.name,
            category: 'PACKAGING',
            quantity: 1,
            unitCost: 14,
          },
        ],
      },
    },
  });

  await Promise.all([
    prisma.printJob.create({
      data: {
        userId: user.id,
        projectId: organizer.id,
        printerId: x1c.id,
        title: 'Çok Renkli Masa Organizeri #14',
        status: 'COMPLETED',
        quantity: 2,
        actualPrintTimeSeconds: 28800,
        totalDeductedGrams: 334,
        realizedCogs: 530,
        salePrice: 1498,
        stockDeducted: true,
        productStockAdded: 2,
        startedAt: daysAgo(4),
        completedAt: daysAgo(4),
        createdAt: daysAgo(4),
        spoolUsages: {
          create: [
            {
              spoolId: spools[0]!.id,
              spoolNameSnapshot: spools[0]!.name,
              plannedGrams: 218,
              deductedGrams: 218,
              unitCostPerGram: 0.78,
            },
            {
              spoolId: spools[1]!.id,
              spoolNameSnapshot: spools[1]!.name,
              plannedGrams: 116,
              deductedGrams: 116,
              unitCostPerGram: 0.64,
            },
          ],
        },
      },
    }),
    prisma.printJob.create({
      data: {
        userId: user.id,
        projectId: organizer.id,
        printerId: x1c.id,
        title: 'Çok Renkli Masa Organizeri #15 (Aktif Baskı)',
        status: 'PRINTING',
        quantity: 2,
        actualPrintTimeSeconds: 28800,
        totalDeductedGrams: 0,
        realizedCogs: 530,
        stockDeducted: false,
        productStockAdded: 0,
        startedAt: daysAgo(0),
        createdAt: daysAgo(0),
        spoolUsages: {
          create: [
            {
              spoolId: spools[0]!.id,
              spoolNameSnapshot: spools[0]!.name,
              plannedGrams: 218,
              deductedGrams: 0,
              unitCostPerGram: 0.78,
            },
            {
              spoolId: spools[1]!.id,
              spoolNameSnapshot: spools[1]!.name,
              plannedGrams: 116,
              deductedGrams: 0,
              unitCostPerGram: 0.64,
            },
          ],
        },
      },
    }),
    prisma.printJob.create({
      data: {
        userId: user.id,
        projectId: organizer.id,
        printerId: x1c.id,
        title: 'Çok Renkli Masa Organizeri #12 (Katman Kayması)',
        status: 'FAILED',
        quantity: 1,
        failureCompletionPct: 45,
        actualPrintTimeSeconds: 6480,
        totalDeductedGrams: 75,
        realizedCogs: 119.25,
        stockDeducted: true,
        productStockAdded: 0,
        startedAt: daysAgo(7),
        completedAt: daysAgo(7),
        createdAt: daysAgo(7),
        spoolUsages: {
          create: [
            {
              spoolId: spools[0]!.id,
              spoolNameSnapshot: spools[0]!.name,
              plannedGrams: 109,
              deductedGrams: 49,
              unitCostPerGram: 0.78,
            },
          ],
        },
      },
    }),
  ]);

  const partner = await prisma.salesPartner.create({
    data: {
      userId: user.id,
      name: 'Moda Tasarım Atölyesi',
      type: 'CONSIGNMENT',
      contactName: 'Selin Kaya',
      phone: '0532 000 11 22',
      location: 'Kadıköy / İstanbul',
      defaultCommissionPct: 20,
      notes: 'Her ayın 15’inde konsinye satış mutabakatı yapılır.',
    },
  });

  await Promise.all([
    prisma.partnerProductStock.create({
      data: {
        userId: user.id,
        partnerId: partner.id,
        projectId: organizer.id,
        quantity: 3,
        deliveredTotalQty: 5,
        soldTotalQty: 2,
        returnedTotalQty: 0,
        lastAgreedUnitPrice: 600,
        lastUnitCogs: 265,
      },
    }),
    prisma.partnerDelivery.create({
      data: {
        userId: user.id,
        partnerId: partner.id,
        status: 'DELIVERED',
        deliveryDate: daysAgo(10),
        dispatchedAt: daysAgo(10),
        deliveredAt: daysAgo(9),
        recipientName: 'Selin Kaya',
        billingMode: 'CONSIGNMENT',
        totalAgreedAmount: 3000,
        notes: 'İlk konsinye vitrin teslimatı',
        items: {
          create: [
            {
              projectId: organizer.id,
              projectNameSnapshot: organizer.name,
              quantity: 5,
              shelfPrice: 750,
              commissionPct: 20,
              agreedUnitPrice: 600,
              unitCogsSnapshot: 265,
            },
          ],
        },
      },
    }),
    prisma.partnerSale.create({
      data: {
        userId: user.id,
        partnerId: partner.id,
        projectId: organizer.id,
        projectNameSnapshot: organizer.name,
        quantity: 2,
        agreedUnitPrice: 600,
        unitCogsSnapshot: 265,
        totalReceivable: 1200,
        estimatedProfit: 670,
        soldAt: daysAgo(3),
        note: 'Hafta sonu mağaza satışı',
      },
    }),
    prisma.partnerPayment.create({
      data: {
        userId: user.id,
        partnerId: partner.id,
        amount: 600,
        method: 'BANK_TRANSFER',
        paidAt: daysAgo(2),
        note: 'Kısmi havale tahsilatı',
      },
    }),
  ]);

  process.stdout.write(
    `LayerCost PostgreSQL demo verisi oluşturuldu (${demoEmail} / demo1234).\n`,
  );
}

main()
  .catch((err) => {
    process.stderr.write(`Seed hatası: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
