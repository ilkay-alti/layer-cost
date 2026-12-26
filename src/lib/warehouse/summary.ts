import type { ProjectDTO, SpoolDTO, SupplyItemDTO } from '@/lib/repository/types';

export interface WarehouseSummary {
  finishedGoodsTotalUnits: number;
  finishedGoodsAssetValue: number;
  finishedGoodsRetailValue: number;
  lowFinishedProjects: ProjectDTO[];
  activeSpoolCount: number;
  filamentTotalGrams: number;
  filamentAssetValue: number;
  criticalSpools: SpoolDTO[];
  supplyItemCount: number;
  totalWarehouseAssetValue: number;
  totalAlertCount: number;
}

export function computeWarehouseSummary(input: {
  projects: ProjectDTO[];
  spools: SpoolDTO[];
  supplies: SupplyItemDTO[];
}): WarehouseSummary {
  const finishedGoodsTotalUnits = input.projects.reduce(
    (sum, p) => sum + Math.max(0, p.warehouseStockQty),
    0,
  );

  const finishedGoodsAssetValue = input.projects.reduce(
    (sum, p) => sum + Math.max(0, p.warehouseStockQty) * Math.max(0, p.calculatedCogs),
    0,
  );

  const finishedGoodsRetailValue = input.projects.reduce(
    (sum, p) => sum + Math.max(0, p.warehouseStockQty) * Math.max(0, p.suggestedRetailPrice),
    0,
  );

  const lowFinishedProjects = input.projects
    .filter((p) => p.warehouseStockQty <= p.minStockQty)
    .sort(
      (a, b) => a.warehouseStockQty - a.minStockQty - (b.warehouseStockQty - b.minStockQty),
    );

  const activeSpools = input.spools.filter((s) => s.status !== 'ARCHIVED');

  const filamentTotalGrams = activeSpools.reduce(
    (sum, s) => sum + Math.max(0, s.remainingGrams),
    0,
  );

  const filamentAssetValue = activeSpools.reduce((sum, s) => {
    if (s.initialWeightGrams <= 0 || s.remainingGrams <= 0) return sum;
    return sum + (s.purchasePrice / s.initialWeightGrams) * s.remainingGrams;
  }, 0);

  const criticalSpools = activeSpools
    .filter((s) => s.status === 'LOW' || s.status === 'EMPTY')
    .sort((a, b) => a.remainingGrams - b.remainingGrams);

  const totalWarehouseAssetValue = finishedGoodsAssetValue + filamentAssetValue;

  return {
    finishedGoodsTotalUnits,
    finishedGoodsAssetValue: Number(finishedGoodsAssetValue.toFixed(2)),
    finishedGoodsRetailValue: Number(finishedGoodsRetailValue.toFixed(2)),
    lowFinishedProjects,
    activeSpoolCount: activeSpools.length,
    filamentTotalGrams,
    filamentAssetValue: Number(filamentAssetValue.toFixed(2)),
    criticalSpools,
    supplyItemCount: input.supplies.length,
    totalWarehouseAssetValue: Number(totalWarehouseAssetValue.toFixed(2)),
    totalAlertCount: lowFinishedProjects.length + criticalSpools.length,
  };
}
