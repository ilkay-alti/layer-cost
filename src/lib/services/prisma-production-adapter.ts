import type {
  DeliveryStatus,
  PartnerType,
  PaymentMethod,
  Prisma,
  PrintJobStatus,
  ProductStockTxType,
  SpoolTxType,
} from '@prisma/client';
import type { SpoolStatusValue } from './inventory-service';
import type {
  DeliveryStatusValue,
  JobStatusValue,
  PartnerTypeValue,
  ProductionPartnerDbClient,
} from './production-partner-service';

type TxClient = Prisma.TransactionClient;

export function createPrismaProductionAdapter(tx: TxClient): ProductionPartnerDbClient {
  return {
    async getLowStockThreshold(userId: string) {
      const settings = await tx.userSettings.findUnique({ where: { userId } });
      return settings?.lowStockThresholdGrams ?? 150;
    },
    async findSpoolById(id: string) {
      const spool = await tx.spool.findUnique({ where: { id } });
      if (!spool) return null;
      return {
        id: spool.id,
        userId: spool.userId,
        qrToken: spool.qrToken,
        name: spool.name,
        initialWeightGrams: spool.initialWeightGrams,
        remainingGrams: spool.remainingGrams,
        tareWeightGrams: spool.tareWeightGrams,
        lowStockThresholdGrams: spool.lowStockThresholdGrams,
        status: spool.status as SpoolStatusValue,
      };
    },
    async updateSpool(id, data) {
      const spool = await tx.spool.update({ where: { id }, data });
      return {
        id: spool.id,
        userId: spool.userId,
        qrToken: spool.qrToken,
        name: spool.name,
        initialWeightGrams: spool.initialWeightGrams,
        remainingGrams: spool.remainingGrams,
        tareWeightGrams: spool.tareWeightGrams,
        lowStockThresholdGrams: spool.lowStockThresholdGrams,
        status: spool.status as SpoolStatusValue,
      };
    },
    async createSpoolTransaction(data) {
      await tx.spoolTransaction.create({
        data: {
          userId: data.userId,
          spoolId: data.spoolId,
          printJobId: data.printJobId ?? null,
          type: data.type as SpoolTxType,
          deltaGrams: data.deltaGrams,
          balanceAfterGrams: data.balanceAfterGrams,
          note: data.note ?? null,
        },
      });
    },
    async findProjectById(id: string) {
      const proj = await tx.project.findUnique({ where: { id } });
      if (!proj) return null;
      return {
        id: proj.id,
        userId: proj.userId,
        name: proj.name,
        warehouseStockQty: proj.warehouseStockQty,
        calculatedCogs: Number(proj.calculatedCogs),
      };
    },
    async updateProjectStock(id, warehouseStockQty) {
      const proj = await tx.project.update({
        where: { id },
        data: { warehouseStockQty },
      });
      return {
        id: proj.id,
        userId: proj.userId,
        name: proj.name,
        warehouseStockQty: proj.warehouseStockQty,
        calculatedCogs: Number(proj.calculatedCogs),
      };
    },
    async createProductStockTransaction(data) {
      const row = await tx.productStockTransaction.create({
        data: {
          userId: data.userId,
          projectId: data.projectId,
          printJobId: data.printJobId ?? null,
          partnerId: data.partnerId ?? null,
          type: data.type as ProductStockTxType,
          deltaQty: data.deltaQty,
          balanceAfterQty: data.balanceAfterQty,
          unitPrice: data.unitPrice ?? null,
          note: data.note ?? null,
        },
      });
      return {
        id: row.id,
        projectId: row.projectId,
        type: row.type,
        deltaQty: row.deltaQty,
        balanceAfterQty: row.balanceAfterQty,
      };
    },
    async findJobWithUsages(id: string) {
      const job = await tx.printJob.findUnique({
        where: { id },
        include: { spoolUsages: true },
      });
      if (!job) return null;
      return {
        id: job.id,
        userId: job.userId,
        projectId: job.projectId,
        title: job.title,
        status: job.status as JobStatusValue,
        quantity: job.quantity,
        failureCompletionPct: job.failureCompletionPct,
        actualPrintTimeSeconds: job.actualPrintTimeSeconds,
        totalDeductedGrams: job.totalDeductedGrams,
        realizedCogs: Number(job.realizedCogs),
        stockDeducted: job.stockDeducted,
        productStockAdded: job.productStockAdded,
        revertedAt: job.revertedAt,
        usages: job.spoolUsages.map((u) => ({
          id: u.id,
          spoolId: u.spoolId,
          spoolNameSnapshot: u.spoolNameSnapshot,
          plannedGrams: u.plannedGrams,
          deductedGrams: u.deductedGrams,
          unitCostPerGram: Number(u.unitCostPerGram),
        })),
      };
    },
    async updateJobTransition(id, data) {
      if (data.usageUpdates) {
        for (const u of data.usageUpdates) {
          await tx.printJobSpoolUsage.update({
            where: { id: u.id },
            data: { deductedGrams: u.deductedGrams },
          });
        }
      }
      const updated = await tx.printJob.update({
        where: { id },
        data: {
          status: data.status as PrintJobStatus,
          ...(data.failureCompletionPct !== undefined
            ? { failureCompletionPct: data.failureCompletionPct }
            : {}),
          ...(data.totalDeductedGrams !== undefined
            ? { totalDeductedGrams: data.totalDeductedGrams }
            : {}),
          ...(data.realizedCogs !== undefined ? { realizedCogs: data.realizedCogs } : {}),
          ...(data.stockDeducted !== undefined ? { stockDeducted: data.stockDeducted } : {}),
          ...(data.productStockAdded !== undefined
            ? { productStockAdded: data.productStockAdded }
            : {}),
          ...(data.startedAt !== undefined ? { startedAt: data.startedAt } : {}),
          ...(data.completedAt !== undefined ? { completedAt: data.completedAt } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
        },
        include: { spoolUsages: true },
      });
      return {
        id: updated.id,
        userId: updated.userId,
        projectId: updated.projectId,
        title: updated.title,
        status: updated.status as JobStatusValue,
        quantity: updated.quantity,
        failureCompletionPct: updated.failureCompletionPct,
        actualPrintTimeSeconds: updated.actualPrintTimeSeconds,
        totalDeductedGrams: updated.totalDeductedGrams,
        realizedCogs: Number(updated.realizedCogs),
        stockDeducted: updated.stockDeducted,
        productStockAdded: updated.productStockAdded,
        revertedAt: updated.revertedAt,
        usages: updated.spoolUsages.map((u) => ({
          id: u.id,
          spoolId: u.spoolId,
          spoolNameSnapshot: u.spoolNameSnapshot,
          plannedGrams: u.plannedGrams,
          deductedGrams: u.deductedGrams,
          unitCostPerGram: Number(u.unitCostPerGram),
        })),
      };
    },
    async findPartnerById(id: string) {
      const p = await tx.salesPartner.findUnique({ where: { id } });
      if (!p) return null;
      return {
        id: p.id,
        userId: p.userId,
        name: p.name,
        type: p.type as PartnerTypeValue,
        defaultCommissionPct: Number(p.defaultCommissionPct),
      };
    },
    async findPartnerStock(partnerId, projectId) {
      const s = await tx.partnerProductStock.findUnique({
        where: { partnerId_projectId: { partnerId, projectId } },
      });
      if (!s) return null;
      return {
        id: s.id,
        userId: s.userId,
        partnerId: s.partnerId,
        projectId: s.projectId,
        quantity: s.quantity,
        deliveredTotalQty: s.deliveredTotalQty,
        soldTotalQty: s.soldTotalQty,
        returnedTotalQty: s.returnedTotalQty,
        lastAgreedUnitPrice: Number(s.lastAgreedUnitPrice),
        lastUnitCogs: Number(s.lastUnitCogs),
      };
    },
    async upsertPartnerStock(data) {
      const existing = await tx.partnerProductStock.findUnique({
        where: {
          partnerId_projectId: { partnerId: data.partnerId, projectId: data.projectId },
        },
      });
      const row = existing
        ? await tx.partnerProductStock.update({
            where: { id: existing.id },
            data: {
              quantity: existing.quantity + data.quantityDelta,
              deliveredTotalQty: existing.deliveredTotalQty + data.deliveredDelta,
              soldTotalQty: existing.soldTotalQty + data.soldDelta,
              returnedTotalQty: existing.returnedTotalQty + data.returnedDelta,
              lastAgreedUnitPrice: data.lastAgreedUnitPrice,
              lastUnitCogs: data.lastUnitCogs,
            },
          })
        : await tx.partnerProductStock.create({
            data: {
              userId: data.userId,
              partnerId: data.partnerId,
              projectId: data.projectId,
              quantity: data.quantityDelta,
              deliveredTotalQty: data.deliveredDelta,
              soldTotalQty: data.soldDelta,
              returnedTotalQty: data.returnedDelta,
              lastAgreedUnitPrice: data.lastAgreedUnitPrice,
              lastUnitCogs: data.lastUnitCogs,
            },
          });
      return {
        id: row.id,
        userId: row.userId,
        partnerId: row.partnerId,
        projectId: row.projectId,
        quantity: row.quantity,
        deliveredTotalQty: row.deliveredTotalQty,
        soldTotalQty: row.soldTotalQty,
        returnedTotalQty: row.returnedTotalQty,
        lastAgreedUnitPrice: Number(row.lastAgreedUnitPrice),
        lastUnitCogs: Number(row.lastUnitCogs),
      };
    },
    async createDelivery(data) {
      const created = await tx.partnerDelivery.create({
        data: {
          userId: data.userId,
          partnerId: data.partnerId,
          status: data.status as DeliveryStatus,
          deliveryDate: data.deliveryDate,
          dispatchedAt: data.dispatchedAt ?? null,
          deliveredAt: data.deliveredAt ?? null,
          trackingCode: data.trackingCode ?? null,
          recipientName: data.recipientName ?? null,
          billingMode: data.billingMode as PartnerType,
          totalAgreedAmount: data.totalAgreedAmount,
          notes: data.notes ?? null,
          items: {
            create: data.items.map((item) => ({
              projectId: item.projectId,
              projectNameSnapshot: item.projectNameSnapshot,
              quantity: item.quantity,
              shelfPrice: item.shelfPrice ?? null,
              commissionPct: item.commissionPct,
              agreedUnitPrice: item.agreedUnitPrice,
              unitCogsSnapshot: item.unitCogsSnapshot,
            })),
          },
        },
      });
      return {
        id: created.id,
        status: created.status as DeliveryStatusValue,
        billingMode: created.billingMode as PartnerTypeValue,
        totalAgreedAmount: Number(created.totalAgreedAmount),
      };
    },
    async findDeliveryWithItems(id) {
      const row = await tx.partnerDelivery.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!row) return null;
      return {
        id: row.id,
        userId: row.userId,
        partnerId: row.partnerId,
        status: row.status as DeliveryStatusValue,
        billingMode: row.billingMode as PartnerTypeValue,
        items: row.items.map((item) => ({
          projectId: item.projectId,
          projectNameSnapshot: item.projectNameSnapshot,
          quantity: item.quantity,
          agreedUnitPrice: Number(item.agreedUnitPrice),
          unitCogsSnapshot: Number(item.unitCogsSnapshot),
        })),
      };
    },
    async updateDeliveryStatus(id, data) {
      await tx.partnerDelivery.update({
        where: { id },
        data: {
          status: data.status as DeliveryStatus,
          ...(data.dispatchedAt !== undefined ? { dispatchedAt: data.dispatchedAt } : {}),
          ...(data.deliveredAt !== undefined ? { deliveredAt: data.deliveredAt } : {}),
          ...(data.trackingCode !== undefined ? { trackingCode: data.trackingCode } : {}),
          ...(data.recipientName !== undefined ? { recipientName: data.recipientName } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
        },
      });
    },
    async createSale(data) {
      const created = await tx.partnerSale.create({
        data: {
          userId: data.userId,
          partnerId: data.partnerId,
          projectId: data.projectId,
          projectNameSnapshot: data.projectNameSnapshot,
          quantity: data.quantity,
          agreedUnitPrice: data.agreedUnitPrice,
          unitCogsSnapshot: data.unitCogsSnapshot,
          totalReceivable: data.totalReceivable,
          estimatedProfit: data.estimatedProfit,
          soldAt: data.soldAt,
          note: data.note ?? null,
        },
      });
      return {
        id: created.id,
        totalReceivable: Number(created.totalReceivable),
        estimatedProfit: Number(created.estimatedProfit),
      };
    },
    async createPayment(data) {
      const created = await tx.partnerPayment.create({
        data: {
          userId: data.userId,
          partnerId: data.partnerId,
          amount: data.amount,
          method: data.method as PaymentMethod,
          paidAt: data.paidAt,
          note: data.note ?? null,
        },
      });
      return { id: created.id, amount: Number(created.amount) };
    },
  };
}
