import type {
  AdjustSpoolInput,
  CreatePrintJobInput,
  QrQuickActionInput,
} from '@/lib/repository/types';

export type SpoolStatusValue = 'ACTIVE' | 'LOW' | 'EMPTY' | 'ARCHIVED';

export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

export interface ServiceSpool {
  id: string;
  userId: string;
  qrToken: string;
  name: string;
  initialWeightGrams: number;
  remainingGrams: number;
  tareWeightGrams: number | null;
  lowStockThresholdGrams: number | null;
  status: SpoolStatusValue;
}

export interface ServiceTransaction {
  id: string;
  userId: string;
  spoolId: string;
  printJobId: string | null;
  reversedTransactionId: string | null;
  type: string;
  deltaGrams: number;
  balanceAfterGrams: number;
  note: string | null;
}

export interface ServiceJob {
  id: string;
  userId: string;
  projectId?: string | null;
  title: string;
  status: string;
  totalDeductedGrams: number;
  stockDeducted: boolean;
  productStockAdded?: number;
  revertedAt: Date | null;
}

export interface ServiceSlot {
  id: string;
  printerUserId: string;
  spoolId: string | null;
}

export interface InventoryDbClient {
  getLowStockThreshold(userId: string): Promise<number>;
  findSpoolById(id: string): Promise<ServiceSpool | null>;
  findSpoolByQr(qrToken: string): Promise<ServiceSpool | null>;
  updateSpool(
    id: string,
    data: {
      remainingGrams?: number;
      status?: SpoolStatusValue;
      tareWeightGrams?: number | null;
    },
  ): Promise<ServiceSpool>;
  createSpoolTransaction(data: {
    userId: string;
    spoolId: string;
    printJobId?: string | null;
    reversedTransactionId?: string | null;
    type: string;
    deltaGrams: number;
    balanceAfterGrams: number;
    note?: string | null;
  }): Promise<ServiceTransaction>;
  findSlotById(slotId: string): Promise<ServiceSlot | null>;
  clearSpoolFromAllSlots(spoolId: string): Promise<void>;
  setSlotSpool(slotId: string, spoolId: string | null): Promise<void>;
  createPrintJob(data: {
    userId: string;
    projectId?: string | null;
    printerId?: string | null;
    title: string;
    status: string;
    quantity: number;
    failureCompletionPct?: number | null;
    actualPrintTimeSeconds: number;
    totalDeductedGrams: number;
    realizedCogs: number;
    salePrice?: number | null;
    stockDeducted: boolean;
    productStockAdded?: number;
    startedAt?: Date | null;
    completedAt?: Date | null;
    notes?: string | null;
    usages: Array<{
      spoolId: string | null;
      spoolNameSnapshot: string;
      plannedGrams: number;
      deductedGrams: number;
      unitCostPerGram: number;
    }>;
  }): Promise<ServiceJob>;
  findPrintJobById(jobId: string): Promise<ServiceJob | null>;
  findDeductionTransactionsForJob(jobId: string): Promise<ServiceTransaction[]>;
  markPrintJobReverted(jobId: string, revertedAt: Date): Promise<ServiceJob>;
  adjustProjectStockForJob?: (data: {
    userId: string;
    projectId: string;
    printJobId: string;
    deltaQty: number;
    type: 'PRINT_COMPLETED' | 'PRINT_REVERT';
    note: string;
  }) => Promise<number>;
}

function nextStatus(
  remainingGrams: number,
  spoolThreshold: number | null,
  globalThreshold: number,
  currentStatus: SpoolStatusValue,
): SpoolStatusValue {
  if (currentStatus === 'ARCHIVED') return 'ARCHIVED';
  if (remainingGrams <= 0) return 'EMPTY';
  if (remainingGrams <= (spoolThreshold ?? globalThreshold)) return 'LOW';
  return 'ACTIVE';
}

export async function adjustSpoolStock(
  db: InventoryDbClient,
  userId: string,
  spoolId: string,
  input: AdjustSpoolInput,
): Promise<{ spool: ServiceSpool; transaction: ServiceTransaction }> {
  const spool = await db.findSpoolById(spoolId);
  if (!spool || spool.userId !== userId) {
    throw new ServiceError('Makara bulunamadı.', 404);
  }

  const globalThreshold = await db.getLowStockThreshold(userId);
  const previous = spool.remainingGrams;
  let after = previous;
  let txType = 'MANUAL_ADJUSTMENT';
  let note: string | null = input.note ?? null;
  let tareUpdate: number | null | undefined;

  if (input.mode === 'DELTA') {
    after = Math.max(0, previous + input.deltaGrams);
    txType = input.type ?? 'MANUAL_ADJUSTMENT';
  } else if (input.mode === 'WEIGH_IN') {
    const tare = input.tareWeightGrams ?? spool.tareWeightGrams ?? 0;
    if (input.tareWeightGrams !== undefined) {
      tareUpdate = input.tareWeightGrams;
    }
    after = Math.max(0, input.grossScaleGrams - tare);
    txType = 'WEIGH_IN_SYNC';
    note = note ?? `Tartım senkronizasyonu (Brüt: ${input.grossScaleGrams} g, Dara: ${tare} g)`;
  } else {
    after = 0;
    txType = 'MANUAL_ADJUSTMENT';
    note = note ?? 'Makara tükendi olarak işaretlendi';
  }

  const actualDelta = after - previous;
  const status = nextStatus(
    after,
    spool.lowStockThresholdGrams,
    globalThreshold,
    spool.status === 'ARCHIVED' ? 'ACTIVE' : spool.status,
  );

  const updated = await db.updateSpool(spool.id, {
    remainingGrams: after,
    status,
    ...(tareUpdate !== undefined ? { tareWeightGrams: tareUpdate } : {}),
  });

  const transaction = await db.createSpoolTransaction({
    userId,
    spoolId: spool.id,
    type: txType,
    deltaGrams: actualDelta,
    balanceAfterGrams: after,
    note,
  });

  return { spool: updated, transaction };
}

export async function assignSpoolToAmsSlot(
  db: InventoryDbClient,
  userId: string,
  slotId: string,
  spoolId: string | null,
): Promise<void> {
  const slot = await db.findSlotById(slotId);
  if (!slot || slot.printerUserId !== userId) {
    throw new ServiceError('AMS slotu bulunamadı.', 404);
  }

  if (spoolId) {
    const spool = await db.findSpoolById(spoolId);
    if (!spool || spool.userId !== userId) {
      throw new ServiceError('Makara bulunamadı.', 404);
    }
    await db.clearSpoolFromAllSlots(spoolId);
  }

  await db.setSlotSpool(slotId, spoolId);
}

export async function createPrintJobWithDeduction(
  db: InventoryDbClient,
  userId: string,
  input: CreatePrintJobInput,
): Promise<ServiceJob> {
  const globalThreshold = await db.getLowStockThreshold(userId);
  const shouldDeduct = input.status === 'COMPLETED' || input.status === 'FAILED';
  const factor = input.status === 'FAILED' ? (input.failureCompletionPct ?? 100) / 100 : 1;

  const usages: Array<{
    spoolId: string | null;
    spoolNameSnapshot: string;
    plannedGrams: number;
    deductedGrams: number;
    unitCostPerGram: number;
  }> = [];

  const pendingTxs: Array<{
    spoolId: string;
    deltaGrams: number;
    balanceAfterGrams: number;
    note: string;
  }> = [];

  let totalDeductedGrams = 0;

  for (const fil of input.filaments) {
    const planned = Math.max(0, Math.round(fil.plannedGrams * input.quantity));
    const desired = shouldDeduct ? Math.round(planned * factor) : 0;
    let actualDeducted = 0;

    if (fil.spoolId) {
      const spool = await db.findSpoolById(fil.spoolId);
      if (!spool || spool.userId !== userId) {
        throw new ServiceError('Bağlı makara bulunamadı.', 404);
      }

      if (shouldDeduct && desired > 0) {
        const after = Math.max(0, spool.remainingGrams - desired);
        actualDeducted = spool.remainingGrams - after;

        if (actualDeducted > 0) {
          const status = nextStatus(
            after,
            spool.lowStockThresholdGrams,
            globalThreshold,
            spool.status,
          );
          await db.updateSpool(spool.id, { remainingGrams: after, status });
          pendingTxs.push({
            spoolId: spool.id,
            deltaGrams: -actualDeducted,
            balanceAfterGrams: after,
            note:
              input.status === 'FAILED'
                ? `Baskı (Hatalı %${input.failureCompletionPct ?? 100}): ${input.title}`
                : `Baskı: ${input.title}`,
          });
        }
      }
    }

    totalDeductedGrams += actualDeducted;
    usages.push({
      spoolId: fil.spoolId ?? null,
      spoolNameSnapshot: fil.spoolNameSnapshot,
      plannedGrams: planned,
      deductedGrams: actualDeducted,
      unitCostPerGram: fil.unitCostPerGram,
    });
  }

  const now = new Date();
  const productStockAdded =
    input.status === 'COMPLETED' && input.projectId ? input.quantity : 0;

  const job = await db.createPrintJob({
    userId,
    projectId: input.projectId ?? null,
    printerId: input.printerId ?? null,
    title: input.title,
    status: input.status,
    quantity: input.quantity,
    failureCompletionPct: input.failureCompletionPct ?? null,
    actualPrintTimeSeconds: input.actualPrintTimeSeconds,
    totalDeductedGrams,
    realizedCogs: input.realizedCogs,
    salePrice: input.salePrice ?? null,
    stockDeducted: totalDeductedGrams > 0,
    productStockAdded,
    startedAt: input.status === 'PRINTING' || shouldDeduct ? now : null,
    completedAt: shouldDeduct ? now : null,
    notes: input.notes ?? null,
    usages,
  });

  if (productStockAdded > 0 && input.projectId && db.adjustProjectStockForJob) {
    await db.adjustProjectStockForJob({
      userId,
      projectId: input.projectId,
      printJobId: job.id,
      deltaQty: productStockAdded,
      type: 'PRINT_COMPLETED',
      note: `Üretim tamamlandı: ${input.title}`,
    });
  }

  for (const tx of pendingTxs) {
    await db.createSpoolTransaction({
      userId,
      spoolId: tx.spoolId,
      printJobId: job.id,
      type: 'PRINT_DEDUCTION',
      deltaGrams: tx.deltaGrams,
      balanceAfterGrams: tx.balanceAfterGrams,
      note: tx.note,
    });
  }

  return job;
}

export async function revertPrintJobDeduction(
  db: InventoryDbClient,
  userId: string,
  jobId: string,
): Promise<ServiceJob> {
  const job = await db.findPrintJobById(jobId);
  if (!job || job.userId !== userId) {
    throw new ServiceError('Baskı kaydı bulunamadı.', 404);
  }
  if (job.revertedAt) {
    throw new ServiceError('Bu baskı kaydının stok düşümü zaten geri alındı.', 409);
  }

  const globalThreshold = await db.getLowStockThreshold(userId);
  const txs = await db.findDeductionTransactionsForJob(jobId);

  for (const tx of txs) {
    const spool = await db.findSpoolById(tx.spoolId);
    if (!spool || spool.userId !== userId) continue;
    const restoreAmount = Math.abs(tx.deltaGrams);
    const after = spool.remainingGrams + restoreAmount;
    const status = nextStatus(
      after,
      spool.lowStockThresholdGrams,
      globalThreshold,
      spool.status,
    );

    await db.updateSpool(spool.id, { remainingGrams: after, status });
    await db.createSpoolTransaction({
      userId,
      spoolId: spool.id,
      printJobId: jobId,
      reversedTransactionId: tx.id,
      type: 'REVERSAL',
      deltaGrams: restoreAmount,
      balanceAfterGrams: after,
      note: `İade: ${job.title}`,
    });
  }

  if (
    job.projectId &&
    job.productStockAdded &&
    job.productStockAdded > 0 &&
    db.adjustProjectStockForJob
  ) {
    await db.adjustProjectStockForJob({
      userId,
      projectId: job.projectId,
      printJobId: jobId,
      deltaQty: -job.productStockAdded,
      type: 'PRINT_REVERT',
      note: `Baskı geri alındı: ${job.title}`,
    });
  }

  return db.markPrintJobReverted(jobId, new Date());
}

export async function handleQrQuickAction(
  db: InventoryDbClient,
  userId: string,
  qrToken: string,
  input: QrQuickActionInput,
): Promise<ServiceSpool> {
  const spool = await db.findSpoolByQr(qrToken);
  if (!spool || spool.userId !== userId) {
    throw new ServiceError('Bu QR koda ait makara bulunamadı.', 404);
  }

  if (input.action === 'ASSIGN_AMS') {
    await assignSpoolToAmsSlot(db, userId, input.slotId, spool.id);
    return spool;
  }

  if (input.action === 'DEDUCT') {
    const res = await adjustSpoolStock(db, userId, spool.id, {
      mode: 'DELTA',
      deltaGrams: -Math.abs(input.grams),
      type: 'QR_QUICK_DEDUCT',
      note: input.note ?? 'QR mobil hızlı düşüm',
    });
    return res.spool;
  }

  if (input.action === 'WEIGH_IN') {
    const res = await adjustSpoolStock(db, userId, spool.id, {
      mode: 'WEIGH_IN',
      grossScaleGrams: input.grossScaleGrams,
      tareWeightGrams: input.tareWeightGrams,
      note: input.note,
    });
    return res.spool;
  }

  const res = await adjustSpoolStock(db, userId, spool.id, {
    mode: 'MARK_EMPTY',
    note: input.note,
  });
  return res.spool;
}
