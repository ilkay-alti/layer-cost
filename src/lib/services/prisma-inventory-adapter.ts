import type { Prisma, SpoolTxType, PrintJobStatus } from '@prisma/client';
import type { InventoryDbClient, SpoolStatusValue } from './inventory-service';

type TxClient = Prisma.TransactionClient;

export function createPrismaInventoryAdapter(tx: TxClient): InventoryDbClient {
  return {
    async getLowStockThreshold(userId: string): Promise<number> {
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
    async findSpoolByQr(qrToken: string) {
      const spool = await tx.spool.findUnique({ where: { qrToken } });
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
      const created = await tx.spoolTransaction.create({
        data: {
          userId: data.userId,
          spoolId: data.spoolId,
          printJobId: data.printJobId ?? null,
          reversedTransactionId: data.reversedTransactionId ?? null,
          type: data.type as SpoolTxType,
          deltaGrams: data.deltaGrams,
          balanceAfterGrams: data.balanceAfterGrams,
          note: data.note ?? null,
        },
      });
      return {
        id: created.id,
        userId: created.userId,
        spoolId: created.spoolId,
        printJobId: created.printJobId,
        reversedTransactionId: created.reversedTransactionId,
        type: created.type,
        deltaGrams: created.deltaGrams,
        balanceAfterGrams: created.balanceAfterGrams,
        note: created.note,
      };
    },
    async findSlotById(slotId: string) {
      const slot = await tx.amsSlot.findUnique({
        where: { id: slotId },
        include: { amsUnit: { include: { printer: { select: { userId: true } } } } },
      });
      if (!slot) return null;
      return {
        id: slot.id,
        printerUserId: slot.amsUnit.printer.userId,
        spoolId: slot.spoolId,
      };
    },
    async clearSpoolFromAllSlots(spoolId: string) {
      await tx.amsSlot.updateMany({
        where: { spoolId },
        data: { spoolId: null },
      });
    },
    async setSlotSpool(slotId: string, spoolId: string | null) {
      await tx.amsSlot.update({
        where: { id: slotId },
        data: { spoolId },
      });
    },
    async createPrintJob(data) {
      const job = await tx.printJob.create({
        data: {
          userId: data.userId,
          projectId: data.projectId ?? null,
          printerId: data.printerId ?? null,
          title: data.title,
          status: data.status as PrintJobStatus,
          quantity: data.quantity,
          failureCompletionPct: data.failureCompletionPct ?? null,
          actualPrintTimeSeconds: data.actualPrintTimeSeconds,
          totalDeductedGrams: data.totalDeductedGrams,
          realizedCogs: data.realizedCogs,
          salePrice: data.salePrice ?? null,
          stockDeducted: data.stockDeducted,
          productStockAdded: data.productStockAdded ?? 0,
          startedAt: data.startedAt ?? null,
          completedAt: data.completedAt ?? null,
          notes: data.notes ?? null,
          spoolUsages: {
            create: data.usages.map((u) => ({
              spoolId: u.spoolId,
              spoolNameSnapshot: u.spoolNameSnapshot,
              plannedGrams: u.plannedGrams,
              deductedGrams: u.deductedGrams,
              unitCostPerGram: u.unitCostPerGram,
            })),
          },
        },
      });
      return {
        id: job.id,
        userId: job.userId,
        projectId: job.projectId,
        title: job.title,
        status: job.status,
        totalDeductedGrams: job.totalDeductedGrams,
        stockDeducted: job.stockDeducted,
        productStockAdded: job.productStockAdded,
        revertedAt: job.revertedAt,
      };
    },
    async findPrintJobById(jobId: string) {
      const job = await tx.printJob.findUnique({ where: { id: jobId } });
      if (!job) return null;
      return {
        id: job.id,
        userId: job.userId,
        projectId: job.projectId,
        title: job.title,
        status: job.status,
        totalDeductedGrams: job.totalDeductedGrams,
        stockDeducted: job.stockDeducted,
        productStockAdded: job.productStockAdded,
        revertedAt: job.revertedAt,
      };
    },
    async findDeductionTransactionsForJob(jobId: string) {
      const rows = await tx.spoolTransaction.findMany({
        where: { printJobId: jobId, type: 'PRINT_DEDUCTION' },
      });
      return rows.map((t) => ({
        id: t.id,
        userId: t.userId,
        spoolId: t.spoolId,
        printJobId: t.printJobId,
        reversedTransactionId: t.reversedTransactionId,
        type: t.type,
        deltaGrams: t.deltaGrams,
        balanceAfterGrams: t.balanceAfterGrams,
        note: t.note,
      }));
    },
    async markPrintJobReverted(jobId: string, revertedAt: Date) {
      const job = await tx.printJob.update({
        where: { id: jobId },
        data: { revertedAt },
      });
      return {
        id: job.id,
        userId: job.userId,
        projectId: job.projectId,
        title: job.title,
        status: job.status,
        totalDeductedGrams: job.totalDeductedGrams,
        stockDeducted: job.stockDeducted,
        productStockAdded: job.productStockAdded,
        revertedAt: job.revertedAt,
      };
    },
    async adjustProjectStockForJob(data) {
      const proj = await tx.project.findFirst({
        where: { id: data.projectId, userId: data.userId },
      });
      if (!proj) return 0;
      const after = Math.max(0, proj.warehouseStockQty + data.deltaQty);
      const actualDelta = after - proj.warehouseStockQty;
      await tx.project.update({
        where: { id: proj.id },
        data: { warehouseStockQty: after },
      });
      if (actualDelta !== 0) {
        await tx.productStockTransaction.create({
          data: {
            userId: data.userId,
            projectId: proj.id,
            printJobId: data.printJobId,
            type: data.type,
            deltaQty: actualDelta,
            balanceAfterQty: after,
            note: data.note,
          },
        });
      }
      return after;
    },
  };
}
