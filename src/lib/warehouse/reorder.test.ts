import { describe, expect, it } from 'vitest';
import type { PrintJobDTO, ProjectDTO, SpoolDTO } from '@/lib/repository/types';
import {
  computeFinishedReorderItems,
  computeSpoolReorderPlan,
  formatReorderShoppingText,
} from './reorder';

function makeSpool(overrides: Partial<SpoolDTO>): SpoolDTO {
  return {
    id: 's-1',
    qrToken: 'LC-S-1',
    brand: 'Bambu Lab',
    name: 'PLA Siyah',
    material: 'PLA',
    subtype: null,
    colorHex: '#18181B',
    colorName: 'Siyah',
    diameterMm: 1.75,
    initialWeightGrams: 1000,
    remainingGrams: 600,
    tareWeightGrams: 250,
    purchasePrice: 750,
    lowStockThresholdGrams: 150,
    status: 'ACTIVE',
    notes: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Tedarik ve Yeniden Sipariş Planlayıcı (reorder.ts)', () => {
  it('MRP eksiği, tükenen ve kritik makaraları önceliklendirir ve gerekli makara adedini hesaplar', () => {
    const spools: SpoolDTO[] = [
      makeSpool({
        id: 's-mrp',
        name: 'Aktif İş İçin Yetmeyen',
        remainingGrams: 300,
        initialWeightGrams: 1000,
        purchasePrice: 700,
        status: 'ACTIVE',
      }),
      makeSpool({
        id: 's-low',
        name: 'Az Kalan Amber',
        remainingGrams: 90,
        purchasePrice: 650,
        status: 'LOW',
      }),
      makeSpool({
        id: 's-empty',
        name: 'Tükenen Beyaz',
        remainingGrams: 0,
        purchasePrice: 600,
        status: 'EMPTY',
      }),
      makeSpool({
        id: 's-healthy',
        name: 'Sağlıklı Gri',
        remainingGrams: 850,
        status: 'ACTIVE',
      }),
      makeSpool({
        id: 's-archived',
        name: 'Arşivli',
        remainingGrams: 0,
        status: 'ARCHIVED',
      }),
    ];

    const jobs: PrintJobDTO[] = [
      {
        id: 'j-1',
        projectId: null,
        printerId: null,
        title: 'Büyük Parti',
        status: 'QUEUED',
        quantity: 10,
        failureCompletionPct: null,
        actualPrintTimeSeconds: 36000,
        totalDeductedGrams: 0,
        realizedCogs: 1000,
        salePrice: null,
        stockDeducted: false,
        productStockAdded: 0,
        revertedAt: null,
        notes: null,
        createdAt: '2026-01-02T00:00:00.000Z',
        spoolUsages: [
          {
            id: 'u-1',
            spoolId: 's-mrp',
            spoolNameSnapshot: 'Aktif İş İçin Yetmeyen',
            plannedGrams: 1600, // 1600 - 300 = 1300g eksik -> 2 makara gerekir!
            deductedGrams: 0,
            unitCostPerGram: 0.7,
          },
        ],
      },
    ];

    const plan = computeSpoolReorderPlan(spools, jobs);

    expect(plan.items.map((i) => i.spoolId)).toEqual(['s-mrp', 's-empty', 's-low']);
    expect(plan.items[0]!.reason).toBe('MRP_SHORTAGE');
    expect(plan.items[0]!.activeMrpDeficitGrams).toBe(1300);
    expect(plan.items[0]!.recommendedSpools).toBe(2);
    expect(plan.items[0]!.estimatedLineTotal).toBe(1400);

    expect(plan.totalSpoolsToOrder).toBe(4); // 2 + 1 + 1
    expect(plan.estimatedTotalCost).toBe(2650); // 1400 + 600 + 650

    const text = formatReorderShoppingText(plan, 'TRY');
    expect(text).toContain('LayerCost Filament Tedarik Listesi');
    expect(text).toContain('Aktif İş İçin Yetmeyen');
    expect(text).toContain('4 makara');
  });

  it('hedef minimum stoğun altındaki mamul parçaların eksik üretim adedini sıralar', () => {
    const projects = [
      {
        id: 'p1',
        name: 'Az Eksik',
        qrToken: 'LC-P1',
        warehouseStockQty: 2,
        minStockQty: 4,
      },
      {
        id: 'p2',
        name: 'Çok Eksik',
        qrToken: 'LC-P2',
        warehouseStockQty: 0,
        minStockQty: 6,
      },
      {
        id: 'p3',
        name: 'Yeterli',
        qrToken: 'LC-P3',
        warehouseStockQty: 5,
        minStockQty: 5,
      },
    ] as ProjectDTO[];

    const reorders = computeFinishedReorderItems(projects);
    expect(reorders.map((r) => ({ id: r.projectId, deficit: r.deficitQty }))).toEqual([
      { id: 'p2', deficit: 6 },
      { id: 'p1', deficit: 2 },
    ]);
  });
});
