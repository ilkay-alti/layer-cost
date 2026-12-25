import { describe, expect, it } from 'vitest';
import {
  checkJobFilamentAvailability,
  computeAggregateMrpShortages,
  computePrinterMaintenanceStats,
} from './mrp';
import type { PrinterDTO, PrintJobDTO, SpoolDTO } from '@/lib/repository/types';

function makeSpool(overrides: Partial<SpoolDTO>): SpoolDTO {
  return {
    id: 'sp-1',
    qrToken: 'QR-1',
    brand: 'Porima',
    name: 'PLA Turuncu',
    material: 'PLA',
    subtype: null,
    colorHex: '#F97316',
    colorName: 'Turuncu',
    diameterMm: 1.75,
    initialWeightGrams: 1000,
    remainingGrams: 100,
    tareWeightGrams: 200,
    purchasePrice: 540,
    lowStockThresholdGrams: 150,
    status: 'LOW',
    notes: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Pre-Flight MRP ve Yazıcı Bakım Saati motoru', () => {
  it('eksik filament gramajını hesaplar ve yeterli alternatif aynı-materyal/yakın-renk makarayı önerir', () => {
    const spools: SpoolDTO[] = [
      makeSpool({ id: 'sp-orange-low', remainingGrams: 100, colorHex: '#F97316' }),
      makeSpool({
        id: 'sp-orange-full',
        name: 'Bambu PLA Turuncu Yedek',
        remainingGrams: 850,
        status: 'ACTIVE',
        colorHex: '#FB923C',
      }),
      makeSpool({
        id: 'sp-black-full',
        name: 'PLA Siyah',
        remainingGrams: 900,
        status: 'ACTIVE',
        colorHex: '#0F172A',
      }),
    ];

    const report = checkJobFilamentAvailability(
      [
        {
          spoolId: 'sp-orange-low',
          spoolNameSnapshot: 'PLA Turuncu',
          plannedGrams: 60, // 3 adet -> 180g gerekiyor, elde 100g -> 80g eksik!
          unitCostPerGram: 0.54,
        },
      ],
      3,
      spools,
    );

    expect(report.hasShortage).toBe(true);
    expect(report.shortages).toHaveLength(1);
    expect(report.shortages[0]!.requiredGrams).toBe(180);
    expect(report.shortages[0]!.availableGrams).toBe(100);
    expect(report.shortages[0]!.deficitGrams).toBe(80);
    expect(report.shortages[0]!.alternativeSpool?.id).toBe('sp-orange-full');
  });

  it('aktif QUEUED ve PRINTING iş emirlerinin toplam makara ihtiyacını birleştirir, tamamlananları hariç tutar', () => {
    const spools: SpoolDTO[] = [
      makeSpool({ id: 'sp-a', name: 'PLA Turuncu', remainingGrams: 120 }),
    ];

    const jobs: PrintJobDTO[] = [
      {
        id: 'j1',
        projectId: 'p1',
        printerId: 'pr1',
        title: 'Aktif 1',
        status: 'PRINTING',
        quantity: 1,
        failureCompletionPct: null,
        actualPrintTimeSeconds: 3600,
        totalDeductedGrams: 0,
        realizedCogs: 100,
        salePrice: 200,
        stockDeducted: false,
        productStockAdded: 0,
        revertedAt: null,
        notes: null,
        createdAt: '2026-12-20T00:00:00.000Z',
        spoolUsages: [
          {
            id: 'u1',
            spoolId: 'sp-a',
            spoolNameSnapshot: 'PLA Turuncu',
            plannedGrams: 80,
            deductedGrams: 0,
            unitCostPerGram: 0.5,
          },
        ],
      },
      {
        id: 'j2',
        projectId: 'p1',
        printerId: 'pr1',
        title: 'Sırada 2',
        status: 'QUEUED',
        quantity: 1,
        failureCompletionPct: null,
        actualPrintTimeSeconds: 3600,
        totalDeductedGrams: 0,
        realizedCogs: 100,
        salePrice: 200,
        stockDeducted: false,
        productStockAdded: 0,
        revertedAt: null,
        notes: null,
        createdAt: '2026-12-20T00:00:00.000Z',
        spoolUsages: [
          {
            id: 'u2',
            spoolId: 'sp-a',
            spoolNameSnapshot: 'PLA Turuncu',
            plannedGrams: 90,
            deductedGrams: 0,
            unitCostPerGram: 0.5,
          },
        ],
      },
      {
        id: 'j3',
        projectId: 'p1',
        printerId: 'pr1',
        title: 'Tamamlandı (Hariç)',
        status: 'COMPLETED',
        quantity: 1,
        failureCompletionPct: null,
        actualPrintTimeSeconds: 3600,
        totalDeductedGrams: 500,
        realizedCogs: 100,
        salePrice: 200,
        stockDeducted: true,
        productStockAdded: 1,
        revertedAt: null,
        notes: null,
        createdAt: '2026-12-19T00:00:00.000Z',
        spoolUsages: [
          {
            id: 'u3',
            spoolId: 'sp-a',
            spoolNameSnapshot: 'PLA Turuncu',
            plannedGrams: 500,
            deductedGrams: 500,
            unitCostPerGram: 0.5,
          },
        ],
      },
    ];

    const mrp = computeAggregateMrpShortages(jobs, spools);
    expect(mrp).toHaveLength(1);
    expect(mrp[0]!.requiredGrams).toBe(170); // 80 + 90
    expect(mrp[0]!.availableGrams).toBe(120);
    expect(mrp[0]!.deficitGrams).toBe(50);
    expect(mrp[0]!.jobCount).toBe(2);
  });

  it('yazıcı çalışma saatini ve bakım durumunu (OK / SOON / OVERDUE) doğru hesaplar', () => {
    const printers: PrinterDTO[] = [
      {
        id: 'pr-1',
        name: 'X1C',
        brand: 'Bambu Lab',
        modelId: 'BL-P001',
        nozzleDiameterMm: 0.4,
        powerWatts: 120,
        purchasePrice: 55000,
        lifespanHours: 3000,
        maintenancePerHour: 5,
        isDefault: true,
        amsUnits: [],
      },
    ];

    const jobs: PrintJobDTO[] = [
      {
        id: 'j-done',
        projectId: null,
        printerId: 'pr-1',
        title: 'Uzun Baskı',
        status: 'COMPLETED',
        quantity: 1,
        failureCompletionPct: null,
        actualPrintTimeSeconds: 260 * 3600, // 260 saat
        totalDeductedGrams: 1000,
        realizedCogs: 500,
        salePrice: 1200,
        stockDeducted: true,
        productStockAdded: 1,
        revertedAt: null,
        notes: null,
        createdAt: '2026-12-10T00:00:00.000Z',
        spoolUsages: [],
      },
    ];

    const stats = computePrinterMaintenanceStats(printers, jobs, 300);
    expect(stats[0]!.totalHours).toBeCloseTo(260, 1);
    expect(stats[0]!.hoursUntilMaintenance).toBeCloseTo(40, 1);
    expect(stats[0]!.health).toBe('SOON'); // %86.7 >= %80 eşiği
    expect(stats[0]!.lifespanUsedPct).toBeCloseTo((260 / 3000) * 100, 1);
  });
});
