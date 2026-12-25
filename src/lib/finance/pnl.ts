import type {
  PartnerDeliveryDTO,
  PartnerPaymentDTO,
  PartnerSaleDTO,
  PrintJobDTO,
  ProjectDTO,
  SalesPartnerDTO,
  SpoolDTO,
} from '@/lib/repository/types';

export type PnlRange = '7d' | '30d' | '90d' | 'all';

export interface PnlProjectRank {
  projectId: string;
  projectName: string;
  unitsSold: number;
  revenue: number;
  cogs: number;
  netProfit: number;
  marginPct: number;
}

export interface PnlPartnerRank {
  partnerId: string;
  partnerName: string;
  revenue: number;
  collected: number;
  pending: number;
  estimatedProfit: number;
}

export interface FinancialPnlSummary {
  range: PnlRange;
  directPrintRevenue: number;
  partnerRevenue: number;
  totalRevenue: number;
  productionCogs: number;
  failureWasteLoss: number;
  netProfit: number;
  netMarginPct: number;
  totalCollectedCash: number;
  totalPendingReceivable: number;
  inventoryAssetValue: number;
  completedJobCount: number;
  failedJobCount: number;
  failureRatePct: number;
  topProjects: PnlProjectRank[];
  topPartners: PnlPartnerRank[];
}

function getCutoffMs(range: PnlRange, nowMs: number): number {
  if (range === 'all') return 0;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return nowMs - days * 86_400_000;
}

function isInRange(isoDate: string, cutoffMs: number): boolean {
  if (cutoffMs === 0) return true;
  const ts = new Date(isoDate).getTime();
  return Number.isFinite(ts) && ts >= cutoffMs;
}

export function computeFinancialPnl(input: {
  range: PnlRange;
  jobs: PrintJobDTO[];
  projects: ProjectDTO[];
  partners: SalesPartnerDTO[];
  deliveries: PartnerDeliveryDTO[];
  partnerSales: PartnerSaleDTO[];
  partnerPayments: PartnerPaymentDTO[];
  spools: SpoolDTO[];
  nowMs?: number;
}): FinancialPnlSummary {
  const cutoff = getCutoffMs(input.range, input.nowMs ?? Date.now());
  const projectMap = new Map(input.projects.map((p) => [p.id, p]));

  const validJobs = input.jobs.filter((j) => !j.revertedAt && isInRange(j.createdAt, cutoff));
  const completedJobs = validJobs.filter((j) => j.status === 'COMPLETED');
  const failedJobs = validJobs.filter((j) => j.status === 'FAILED');

  const directPrintRevenue = completedJobs.reduce((sum, j) => sum + (j.salePrice ?? 0), 0);
  const completedJobsCogs = completedJobs.reduce((sum, j) => sum + j.realizedCogs, 0);
  const failureWasteLoss = failedJobs.reduce((sum, j) => sum + j.realizedCogs, 0);

  const rangeSales = input.partnerSales.filter((s) => isInRange(s.soldAt, cutoff));
  const rangeWholesaleDeliveries = input.deliveries.filter(
    (d) =>
      d.billingMode === 'WHOLESALE' &&
      d.status === 'DELIVERED' &&
      isInRange(d.deliveredAt ?? d.deliveryDate, cutoff),
  );
  const rangePayments = input.partnerPayments.filter((p) => isInRange(p.paidAt, cutoff));

  const consignmentRevenue = rangeSales.reduce((sum, s) => sum + s.totalReceivable, 0);
  const consignmentCogs = rangeSales.reduce(
    (sum, s) => sum + s.quantity * s.unitCogsSnapshot,
    0,
  );

  const wholesaleRevenue = rangeWholesaleDeliveries.reduce(
    (sum, d) => sum + d.totalAgreedAmount,
    0,
  );
  const wholesaleCogs = rangeWholesaleDeliveries.reduce(
    (sum, d) => sum + d.items.reduce((s, item) => s + item.quantity * item.unitCogsSnapshot, 0),
    0,
  );

  const partnerRevenue = consignmentRevenue + wholesaleRevenue;
  const totalRevenue = directPrintRevenue + partnerRevenue;
  const productionCogs = completedJobsCogs + consignmentCogs + wholesaleCogs;
  const netProfit = totalRevenue - productionCogs - failureWasteLoss;
  const netMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const totalCollectedCash = rangePayments.reduce((sum, p) => sum + p.amount, 0);
  const totalPendingReceivable = input.partners.reduce(
    (sum, p) => sum + Math.max(0, p.summary.pendingReceivable),
    0,
  );

  const inventoryAssetValue = input.spools
    .filter((s) => s.status !== 'ARCHIVED')
    .reduce((sum, s) => {
      const unitCost = s.initialWeightGrams > 0 ? s.purchasePrice / s.initialWeightGrams : 0;
      return sum + unitCost * s.remainingGrams;
    }, 0);

  const finishedCount = completedJobs.length + failedJobs.length;
  const failureRatePct = finishedCount > 0 ? (failedJobs.length / finishedCount) * 100 : 0;

  // Parça bazlı kârlılık sıralaması
  const projAgg = new Map<
    string,
    { projectName: string; unitsSold: number; revenue: number; cogs: number }
  >();

  const addProj = (
    projectId: string,
    name: string,
    units: number,
    rev: number,
    cogs: number,
  ) => {
    const prev = projAgg.get(projectId) ?? {
      projectName: name,
      unitsSold: 0,
      revenue: 0,
      cogs: 0,
    };
    prev.unitsSold += units;
    prev.revenue += rev;
    prev.cogs += cogs;
    projAgg.set(projectId, prev);
  };

  for (const job of completedJobs) {
    if (!job.projectId || job.salePrice === null) continue;
    const pName = projectMap.get(job.projectId)?.name ?? job.title;
    addProj(job.projectId, pName, job.quantity, job.salePrice, job.realizedCogs);
  }
  for (const sale of rangeSales) {
    if (!sale.projectId) continue;
    addProj(
      sale.projectId,
      sale.projectNameSnapshot,
      sale.quantity,
      sale.totalReceivable,
      sale.quantity * sale.unitCogsSnapshot,
    );
  }
  for (const del of rangeWholesaleDeliveries) {
    for (const item of del.items) {
      if (!item.projectId) continue;
      addProj(
        item.projectId,
        item.projectNameSnapshot,
        item.quantity,
        item.quantity * item.agreedUnitPrice,
        item.quantity * item.unitCogsSnapshot,
      );
    }
  }

  const topProjects: PnlProjectRank[] = Array.from(projAgg.entries())
    .map(([projectId, row]) => {
      const profit = row.revenue - row.cogs;
      return {
        projectId,
        projectName: row.projectName,
        unitsSold: row.unitsSold,
        revenue: Number(row.revenue.toFixed(2)),
        cogs: Number(row.cogs.toFixed(2)),
        netProfit: Number(profit.toFixed(2)),
        marginPct: row.revenue > 0 ? Number(((profit / row.revenue) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.netProfit - a.netProfit);

  // Bayi bazlı kârlılık & tahsilat sıralaması
  const topPartners: PnlPartnerRank[] = input.partners
    .map((partner) => {
      const pSales = rangeSales.filter((s) => s.partnerId === partner.id);
      const pWholesale = rangeWholesaleDeliveries.filter((d) => d.partnerId === partner.id);
      const pPayments = rangePayments.filter((p) => p.partnerId === partner.id);

      const rev =
        pSales.reduce((s, x) => s + x.totalReceivable, 0) +
        pWholesale.reduce((s, x) => s + x.totalAgreedAmount, 0);
      const prof =
        pSales.reduce((s, x) => s + x.estimatedProfit, 0) +
        pWholesale.reduce(
          (s, d) =>
            s +
            d.items.reduce(
              (acc, item) =>
                acc + item.quantity * (item.agreedUnitPrice - item.unitCogsSnapshot),
              0,
            ),
          0,
        );
      const collected = pPayments.reduce((s, p) => s + p.amount, 0);

      return {
        partnerId: partner.id,
        partnerName: partner.name,
        revenue: Number(rev.toFixed(2)),
        collected: Number(collected.toFixed(2)),
        pending: Number(Math.max(0, partner.summary.pendingReceivable).toFixed(2)),
        estimatedProfit: Number(prof.toFixed(2)),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  return {
    range: input.range,
    directPrintRevenue: Number(directPrintRevenue.toFixed(2)),
    partnerRevenue: Number(partnerRevenue.toFixed(2)),
    totalRevenue: Number(totalRevenue.toFixed(2)),
    productionCogs: Number(productionCogs.toFixed(2)),
    failureWasteLoss: Number(failureWasteLoss.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    netMarginPct: Number(netMarginPct.toFixed(1)),
    totalCollectedCash: Number(totalCollectedCash.toFixed(2)),
    totalPendingReceivable: Number(totalPendingReceivable.toFixed(2)),
    inventoryAssetValue: Number(inventoryAssetValue.toFixed(2)),
    completedJobCount: completedJobs.length,
    failedJobCount: failedJobs.length,
    failureRatePct: Number(failureRatePct.toFixed(1)),
    topProjects,
    topPartners,
  };
}
