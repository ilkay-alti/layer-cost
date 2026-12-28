import { describe, expect, it } from 'vitest';
import type { ProjectDTO, SpoolDTO, SupplyItemDTO } from '@/lib/repository/types';
import { computeWarehouseSummary } from './summary';

function makeProject(overrides: Partial<ProjectDTO>): ProjectDTO {
  return {
    id: 'p-1',
    printerId: null,
    groupId: null,
    group: null,
    qrToken: 'LC-PART-TEST',
    sku: null,
    warehouseStockQty: 5,
    minStockQty: 3,
    name: 'Test Parça',
    description: null,
    tags: [],
    isCatalogVisible: true,
    catalogPrice: null,
    catalogDescription: null,
    sourceFileName: null,
    sourceFileType: 'MANUAL',
    selectedPlateIndex: 1,
    plateCount: 1,
    plateName: null,
    slicerPrinterModelId: null,
    nozzleDiameterMm: 0.4,
    thumbnailDataUrl: null,
    printTimeSeconds: 3600,
    totalWeightGrams: 50,
    flushWeightGrams: 0,
    failureRatePct: 10,
    laborMinutes: 10,
    hourlyLaborRate: 250,
    electricityRatePerKwh: 3.5,
    targetProfitMarginPct: 40,
    marketplaceFeePct: 15,
    vatPct: 20,
    marketplaceFeeOnGross: true,
    calculatedCogs: 100,
    suggestedRetailPrice: 250,
    estimatedNetProfit: 90,
    filaments: [],
    bomItems: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeSpool(overrides: Partial<SpoolDTO>): SpoolDTO {
  return {
    id: 's-1',
    qrToken: 'LC-SPOOL-1',
    brand: 'Bambu Lab',
    name: 'PLA Siyah',
    material: 'PLA',
    subtype: null,
    colorHex: '#111111',
    colorName: 'Siyah',
    diameterMm: 1.75,
    initialWeightGrams: 1000,
    remainingGrams: 500,
    tareWeightGrams: 250,
    purchasePrice: 800,
    lowStockThresholdGrams: 150,
    status: 'ACTIVE',
    notes: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Depo Özet Motoru (computeWarehouseSummary)', () => {
  it('mamul ve hammadde varlık değerlerini doğru toplar, arşivli makaraları hariç tutar', () => {
    const projects: ProjectDTO[] = [
      makeProject({
        id: 'p-ok',
        name: 'Sağlıklı Parça',
        warehouseStockQty: 10,
        minStockQty: 4,
        calculatedCogs: 120,
        suggestedRetailPrice: 300,
      }),
      makeProject({
        id: 'p-edge',
        name: 'Sınırda Parça',
        warehouseStockQty: 3,
        minStockQty: 3,
        calculatedCogs: 50,
        suggestedRetailPrice: 150,
      }),
      makeProject({
        id: 'p-out',
        name: 'Tükenen Parça',
        warehouseStockQty: 0,
        minStockQty: 5,
        calculatedCogs: 80,
        suggestedRetailPrice: 200,
      }),
    ];

    const spools: SpoolDTO[] = [
      makeSpool({ id: 's-active', remainingGrams: 500, purchasePrice: 800, status: 'ACTIVE' }), // 400 TL
      makeSpool({ id: 's-low', remainingGrams: 100, purchasePrice: 600, status: 'LOW' }), // 60 TL
      makeSpool({ id: 's-empty', remainingGrams: 0, purchasePrice: 600, status: 'EMPTY' }), // 0 TL
      makeSpool({
        id: 's-archived',
        remainingGrams: 900,
        purchasePrice: 900,
        status: 'ARCHIVED',
      }), // hariç
      makeSpool({
        id: 's-zero-init',
        initialWeightGrams: 0,
        remainingGrams: 200,
        purchasePrice: 500,
        status: 'ACTIVE',
      }), // 0 bölme koruması
    ];

    const supplies: SupplyItemDTO[] = [
      {
        id: 'sup-1',
        name: 'Mıknatıs',
        category: 'HARDWARE',
        unitCost: 4,
        unitLabel: 'adet',
        supplierUrl: null,
      },
      {
        id: 'sup-2',
        name: 'Kutu',
        category: 'PACKAGING',
        unitCost: 12,
        unitLabel: 'adet',
        supplierUrl: null,
      },
    ];

    const summary = computeWarehouseSummary({ projects, spools, supplies });

    expect(summary.finishedGoodsTotalUnits).toBe(13);
    expect(summary.finishedGoodsAssetValue).toBe(1350); // 10*120 + 3*50
    expect(summary.finishedGoodsRetailValue).toBe(3450); // 10*300 + 3*150
    expect(summary.lowFinishedProjects.map((p) => p.id)).toEqual(['p-out', 'p-edge']);

    expect(summary.activeSpoolCount).toBe(4);
    expect(summary.filamentTotalGrams).toBe(800); // 500 + 100 + 0 + 200 (archived hariç)
    expect(summary.filamentAssetValue).toBe(460); // 400 + 60
    expect(summary.criticalSpools.map((s) => s.id)).toEqual(['s-empty', 's-low']);

    expect(summary.supplyItemCount).toBe(2);
    expect(summary.totalWarehouseAssetValue).toBe(1810); // 1350 + 460
    expect(summary.totalAlertCount).toBe(4); // 2 mamul + 2 makara
  });

  it('boş depoda sıfır değerler döndürür', () => {
    const summary = computeWarehouseSummary({ projects: [], spools: [], supplies: [] });
    expect(summary.totalWarehouseAssetValue).toBe(0);
    expect(summary.totalAlertCount).toBe(0);
    expect(summary.lowFinishedProjects).toEqual([]);
    expect(summary.criticalSpools).toEqual([]);
  });
});
