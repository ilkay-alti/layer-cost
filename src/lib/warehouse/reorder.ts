import { computeAggregateMrpShortages } from '@/lib/production/mrp';
import type { CurrencyCode } from '@/lib/format';
import { formatCurrency, formatGrams } from '@/lib/format';
import type { PrintJobDTO, ProjectDTO, SpoolDTO } from '@/lib/repository/types';

export interface SpoolReorderItem {
  spoolId: string;
  brand: string;
  name: string;
  material: SpoolDTO['material'];
  colorHex: string;
  remainingGrams: number;
  activeMrpDeficitGrams: number;
  recommendedSpools: number;
  estimatedUnitCost: number;
  estimatedLineTotal: number;
  reason: 'MRP_SHORTAGE' | 'EMPTY' | 'LOW_STOCK';
}

export interface SpoolReorderPlan {
  items: SpoolReorderItem[];
  totalSpoolsToOrder: number;
  estimatedTotalCost: number;
}

export interface FinishedReorderItem {
  projectId: string;
  projectName: string;
  qrToken: string;
  warehouseStockQty: number;
  minStockQty: number;
  deficitQty: number;
}

export function computeSpoolReorderPlan(
  spools: SpoolDTO[],
  jobs: PrintJobDTO[],
): SpoolReorderPlan {
  const mrpMap = new Map(
    computeAggregateMrpShortages(jobs, spools).map((m) => [m.spoolId, m.deficitGrams]),
  );

  const items: SpoolReorderItem[] = [];

  for (const spool of spools) {
    if (spool.status === 'ARCHIVED') continue;
    const mrpDeficit = mrpMap.get(spool.id) ?? 0;
    const isCritical = spool.status === 'LOW' || spool.status === 'EMPTY';

    if (!isCritical && mrpDeficit <= 0) continue;

    const spoolCapacity = Math.max(250, spool.initialWeightGrams || 1000);
    const neededGrams = mrpDeficit > 0 ? mrpDeficit : spoolCapacity;
    const recommendedSpools = Math.max(1, Math.ceil(neededGrams / spoolCapacity));
    const estimatedUnitCost = Math.max(0, spool.purchasePrice);
    const estimatedLineTotal = Number((recommendedSpools * estimatedUnitCost).toFixed(2));

    const reason: SpoolReorderItem['reason'] =
      mrpDeficit > 0 ? 'MRP_SHORTAGE' : spool.status === 'EMPTY' ? 'EMPTY' : 'LOW_STOCK';

    items.push({
      spoolId: spool.id,
      brand: spool.brand,
      name: spool.name,
      material: spool.material,
      colorHex: spool.colorHex,
      remainingGrams: spool.remainingGrams,
      activeMrpDeficitGrams: mrpDeficit,
      recommendedSpools,
      estimatedUnitCost,
      estimatedLineTotal,
      reason,
    });
  }

  const priorityOrder: Record<SpoolReorderItem['reason'], number> = {
    MRP_SHORTAGE: 0,
    EMPTY: 1,
    LOW_STOCK: 2,
  };
  items.sort((a, b) => {
    const pDiff = priorityOrder[a.reason] - priorityOrder[b.reason];
    if (pDiff !== 0) return pDiff;
    return a.remainingGrams - b.remainingGrams;
  });

  const totalSpoolsToOrder = items.reduce((sum, i) => sum + i.recommendedSpools, 0);
  const estimatedTotalCost = Number(
    items.reduce((sum, i) => sum + i.estimatedLineTotal, 0).toFixed(2),
  );

  return {
    items,
    totalSpoolsToOrder,
    estimatedTotalCost,
  };
}

export function computeFinishedReorderItems(projects: ProjectDTO[]): FinishedReorderItem[] {
  return projects
    .filter((p) => p.warehouseStockQty < p.minStockQty)
    .map((p) => ({
      projectId: p.id,
      projectName: p.name,
      qrToken: p.qrToken,
      warehouseStockQty: p.warehouseStockQty,
      minStockQty: p.minStockQty,
      deficitQty: Math.max(1, p.minStockQty - p.warehouseStockQty),
    }))
    .sort((a, b) => b.deficitQty - a.deficitQty);
}

export function formatReorderShoppingText(
  plan: SpoolReorderPlan,
  currency: CurrencyCode,
): string {
  if (plan.items.length === 0) {
    return 'LayerCost Tedarik Listesi: Acil sipariş gerektiren makara bulunmuyor.';
  }

  const reasonLabels: Record<SpoolReorderItem['reason'], string> = {
    MRP_SHORTAGE: 'Aktif İş MRP Eksiği',
    EMPTY: 'Tükendi',
    LOW_STOCK: 'Kritik Stok',
  };

  const lines = [
    '📦 LayerCost Filament Tedarik Listesi',
    '──────────────────────────────',
    ...plan.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.brand} ${item.name} (${item.material}) — ${item.recommendedSpools} makara · Tahmini: ${formatCurrency(item.estimatedLineTotal, currency)} [${reasonLabels[item.reason]} · Kalan: ${formatGrams(item.remainingGrams)}]`,
    ),
    '──────────────────────────────',
    `Toplam: ${plan.totalSpoolsToOrder} makara · Tahmini Bütçe: ${formatCurrency(plan.estimatedTotalCost, currency)}`,
  ];

  return lines.join('\n');
}
