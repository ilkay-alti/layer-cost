import { ServiceError, type SpoolStatusValue } from './inventory-service';

export type PartnerTypeValue = 'CONSIGNMENT' | 'WHOLESALE' | 'ONLINE';
export type PaymentMethodValue = 'CASH' | 'BANK_TRANSFER' | 'POS_CARD' | 'OTHER';
export type JobStatusValue = 'QUEUED' | 'PRINTING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type DeliveryStatusValue = 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';

export interface ProductionJobUsage {
  id: string;
  spoolId: string | null;
  spoolNameSnapshot: string;
  plannedGrams: number;
  deductedGrams: number;
  unitCostPerGram: number;
}

export interface ProductionJobRecord {
  id: string;
  userId: string;
  projectId: string | null;
  title: string;
  status: JobStatusValue;
  quantity: number;
  failureCompletionPct: number | null;
  actualPrintTimeSeconds: number;
  totalDeductedGrams: number;
  realizedCogs: number;
  stockDeducted: boolean;
  productStockAdded: number;
  revertedAt: Date | null;
  usages: ProductionJobUsage[];
}

export interface ProductionProjectRecord {
  id: string;
  userId: string;
  name: string;
  warehouseStockQty: number;
  calculatedCogs: number;
}

export interface ProductionSpoolRecord {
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

export interface SalesPartnerRecord {
  id: string;
  userId: string;
  name: string;
  type: PartnerTypeValue;
  defaultCommissionPct: number;
}

export interface PartnerStockRecord {
  id: string;
  userId: string;
  partnerId: string;
  projectId: string;
  quantity: number;
  deliveredTotalQty: number;
  soldTotalQty: number;
  returnedTotalQty: number;
  lastAgreedUnitPrice: number;
  lastUnitCogs: number;
}

export interface ProductionPartnerDbClient {
  getLowStockThreshold(userId: string): Promise<number>;
  findSpoolById(id: string): Promise<ProductionSpoolRecord | null>;
  updateSpool(
    id: string,
    data: { remainingGrams?: number; status?: SpoolStatusValue },
  ): Promise<ProductionSpoolRecord>;
  createSpoolTransaction(data: {
    userId: string;
    spoolId: string;
    printJobId?: string | null;
    type: string;
    deltaGrams: number;
    balanceAfterGrams: number;
    note?: string | null;
  }): Promise<void>;
  findProjectById(id: string): Promise<ProductionProjectRecord | null>;
  updateProjectStock(id: string, warehouseStockQty: number): Promise<ProductionProjectRecord>;
  createProductStockTransaction(data: {
    userId: string;
    projectId: string;
    printJobId?: string | null;
    partnerId?: string | null;
    type: string;
    deltaQty: number;
    balanceAfterQty: number;
    unitPrice?: number | null;
    note?: string | null;
  }): Promise<{
    id: string;
    projectId: string;
    type: string;
    deltaQty: number;
    balanceAfterQty: number;
  }>;
  findJobWithUsages(id: string): Promise<ProductionJobRecord | null>;
  updateJobTransition(
    id: string,
    data: {
      status: JobStatusValue;
      failureCompletionPct?: number | null;
      totalDeductedGrams?: number;
      realizedCogs?: number;
      stockDeducted?: boolean;
      productStockAdded?: number;
      startedAt?: Date | null;
      completedAt?: Date | null;
      notes?: string | null;
      usageUpdates?: Array<{ id: string; deductedGrams: number }>;
    },
  ): Promise<ProductionJobRecord>;
  findPartnerById(id: string): Promise<SalesPartnerRecord | null>;
  findPartnerStock(partnerId: string, projectId: string): Promise<PartnerStockRecord | null>;
  upsertPartnerStock(data: {
    userId: string;
    partnerId: string;
    projectId: string;
    quantityDelta: number;
    deliveredDelta: number;
    soldDelta: number;
    returnedDelta: number;
    lastAgreedUnitPrice: number;
    lastUnitCogs: number;
  }): Promise<PartnerStockRecord>;
  createDelivery(data: {
    userId: string;
    partnerId: string;
    status: DeliveryStatusValue;
    deliveryDate: Date;
    dispatchedAt?: Date | null;
    deliveredAt?: Date | null;
    trackingCode?: string | null;
    recipientName?: string | null;
    billingMode: PartnerTypeValue;
    totalAgreedAmount: number;
    notes?: string | null;
    items: Array<{
      projectId: string;
      projectNameSnapshot: string;
      quantity: number;
      shelfPrice?: number | null;
      commissionPct: number;
      agreedUnitPrice: number;
      unitCogsSnapshot: number;
    }>;
  }): Promise<{
    id: string;
    status?: DeliveryStatusValue;
    billingMode: PartnerTypeValue;
    totalAgreedAmount: number;
  }>;
  findDeliveryWithItems?: (id: string) => Promise<{
    id: string;
    userId: string;
    partnerId: string;
    status: DeliveryStatusValue;
    billingMode: PartnerTypeValue;
    items: Array<{
      projectId: string | null;
      projectNameSnapshot: string;
      quantity: number;
      agreedUnitPrice: number;
      unitCogsSnapshot: number;
    }>;
  } | null>;
  updateDeliveryStatus?: (
    id: string,
    data: {
      status: DeliveryStatusValue;
      dispatchedAt?: Date | null;
      deliveredAt?: Date | null;
      trackingCode?: string | null;
      recipientName?: string | null;
      notes?: string | null;
    },
  ) => Promise<void>;
  createSale(data: {
    userId: string;
    partnerId: string;
    projectId: string;
    projectNameSnapshot: string;
    quantity: number;
    agreedUnitPrice: number;
    unitCogsSnapshot: number;
    totalReceivable: number;
    estimatedProfit: number;
    soldAt: Date;
    note?: string | null;
  }): Promise<{ id: string; totalReceivable: number; estimatedProfit: number }>;
  createPayment(data: {
    userId: string;
    partnerId: string;
    amount: number;
    method: PaymentMethodValue;
    paidAt: Date;
    note?: string | null;
  }): Promise<{ id: string; amount: number }>;
}

export function computeAgreedUnitPrice(shelfPrice: number, commissionPct: number): number {
  const safePrice = Number.isFinite(shelfPrice) && shelfPrice > 0 ? shelfPrice : 0;
  const safeCommission =
    Number.isFinite(commissionPct) && commissionPct >= 0 && commissionPct <= 100
      ? commissionPct
      : 0;
  return Number((safePrice * (1 - safeCommission / 100)).toFixed(2));
}

export interface PartnerSummaryMetrics {
  currentStockQty: number;
  deliveredTotalQty: number;
  soldTotalQty: number;
  returnedTotalQty: number;
  consignmentStockValue: number;
  totalReceivable: number;
  totalCollected: number;
  pendingReceivable: number;
  estimatedProfit: number;
}

export function computePartnerSummary(
  deliveries: Array<{
    status?: DeliveryStatusValue;
    billingMode: PartnerTypeValue;
    totalAgreedAmount: number;
  }>,
  sales: Array<{ totalReceivable: number; estimatedProfit: number }>,
  payments: Array<{ amount: number }>,
  stocks: Array<{
    quantity: number;
    deliveredTotalQty: number;
    soldTotalQty: number;
    returnedTotalQty: number;
    lastAgreedUnitPrice: number;
    lastUnitCogs: number;
  }>,
): PartnerSummaryMetrics {
  const currentStockQty = stocks.reduce((sum, s) => sum + s.quantity, 0);
  const deliveredTotalQty = stocks.reduce((sum, s) => sum + s.deliveredTotalQty, 0);
  const soldTotalQty = stocks.reduce((sum, s) => sum + s.soldTotalQty, 0);
  const returnedTotalQty = stocks.reduce((sum, s) => sum + s.returnedTotalQty, 0);
  const consignmentStockValue = stocks.reduce(
    (sum, s) => sum + s.quantity * s.lastAgreedUnitPrice,
    0,
  );

  const wholesaleReceivable = deliveries
    .filter((d) => d.billingMode === 'WHOLESALE' && (d.status ?? 'DELIVERED') === 'DELIVERED')
    .reduce((sum, d) => sum + d.totalAgreedAmount, 0);

  const consignmentReceivable = sales.reduce((sum, s) => sum + s.totalReceivable, 0);
  const totalReceivable = Number((wholesaleReceivable + consignmentReceivable).toFixed(2));
  const totalCollected = Number(payments.reduce((sum, p) => sum + p.amount, 0).toFixed(2));
  const pendingReceivable = Number((totalReceivable - totalCollected).toFixed(2));

  const consignmentProfit = sales.reduce((sum, s) => sum + s.estimatedProfit, 0);
  const estimatedProfit = Number(consignmentProfit.toFixed(2));

  return {
    currentStockQty,
    deliveredTotalQty,
    soldTotalQty,
    returnedTotalQty,
    consignmentStockValue: Number(consignmentStockValue.toFixed(2)),
    totalReceivable,
    totalCollected,
    pendingReceivable,
    estimatedProfit,
  };
}

function nextSpoolStatus(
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

export async function transitionPrintJob(
  db: ProductionPartnerDbClient,
  userId: string,
  jobId: string,
  input: {
    nextStatus: 'PRINTING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
    failureCompletionPct?: number | null;
    note?: string;
  },
): Promise<ProductionJobRecord> {
  const job = await db.findJobWithUsages(jobId);
  if (!job || job.userId !== userId) {
    throw new ServiceError('Baskı kaydı bulunamadı.', 404);
  }

  if (job.status === 'COMPLETED' || job.status === 'FAILED' || job.status === 'CANCELLED') {
    throw new ServiceError('Bu baskı kaydı zaten sonlandı; durumu tekrar değiştirilemez.', 409);
  }

  const now = new Date();

  if (input.nextStatus === 'PRINTING') {
    if (job.status === 'PRINTING') return job;
    return db.updateJobTransition(job.id, {
      status: 'PRINTING',
      startedAt: now,
      notes: input.note ?? undefined,
    });
  }

  if (input.nextStatus === 'CANCELLED') {
    return db.updateJobTransition(job.id, {
      status: 'CANCELLED',
      completedAt: now,
      notes: input.note ?? undefined,
    });
  }

  const isFailed = input.nextStatus === 'FAILED';
  if (
    isFailed &&
    (!input.failureCompletionPct ||
      input.failureCompletionPct < 1 ||
      input.failureCompletionPct > 100)
  ) {
    throw new ServiceError(
      'Başarısız baskı için %1–100 arasında tamamlanma oranı gereklidir.',
      400,
    );
  }

  const factor = isFailed ? (input.failureCompletionPct ?? 100) / 100 : 1;
  const globalThreshold = await db.getLowStockThreshold(userId);
  let totalDeductedGrams = 0;
  const usageUpdates: Array<{ id: string; deductedGrams: number }> = [];

  for (const usage of job.usages) {
    const desired = Math.round(usage.plannedGrams * factor);
    let actualDeducted = 0;

    if (usage.spoolId && desired > 0) {
      const spool = await db.findSpoolById(usage.spoolId);
      if (spool && spool.userId === userId) {
        const after = Math.max(0, spool.remainingGrams - desired);
        actualDeducted = spool.remainingGrams - after;
        if (actualDeducted > 0) {
          const status = nextSpoolStatus(
            after,
            spool.lowStockThresholdGrams,
            globalThreshold,
            spool.status,
          );
          await db.updateSpool(spool.id, { remainingGrams: after, status });
          await db.createSpoolTransaction({
            userId,
            spoolId: spool.id,
            printJobId: job.id,
            type: 'PRINT_DEDUCTION',
            deltaGrams: -actualDeducted,
            balanceAfterGrams: after,
            note: isFailed
              ? `Baskı (Hatalı %${input.failureCompletionPct}): ${job.title}`
              : `Baskı Tamamlandı: ${job.title}`,
          });
        }
      }
    }

    totalDeductedGrams += actualDeducted;
    usageUpdates.push({ id: usage.id, deductedGrams: actualDeducted });
  }

  let productStockAdded = 0;
  if (!isFailed && job.projectId) {
    const project = await db.findProjectById(job.projectId);
    if (project && project.userId === userId) {
      const nextQty = project.warehouseStockQty + job.quantity;
      await db.updateProjectStock(project.id, nextQty);
      await db.createProductStockTransaction({
        userId,
        projectId: project.id,
        printJobId: job.id,
        type: 'PRINT_COMPLETED',
        deltaQty: job.quantity,
        balanceAfterQty: nextQty,
        note: `Üretim tamamlandı: ${job.title}`,
      });
      productStockAdded = job.quantity;
    }
  }

  return db.updateJobTransition(job.id, {
    status: input.nextStatus,
    failureCompletionPct: isFailed ? (input.failureCompletionPct ?? 100) : null,
    totalDeductedGrams,
    realizedCogs: Number((job.realizedCogs * factor).toFixed(2)),
    stockDeducted: totalDeductedGrams > 0,
    productStockAdded,
    completedAt: now,
    notes: input.note ?? undefined,
    usageUpdates,
  });
}

export async function adjustProductStock(
  db: ProductionPartnerDbClient,
  userId: string,
  projectId: string,
  input: {
    type: 'MANUAL_ADJUSTMENT' | 'DIRECT_SALE';
    deltaQty: number;
    unitPrice?: number | null;
    note?: string;
  },
): Promise<{ project: ProductionProjectRecord; balanceAfterQty: number }> {
  const project = await db.findProjectById(projectId);
  if (!project || project.userId !== userId) {
    throw new ServiceError('Parça/proje bulunamadı.', 404);
  }
  if (input.deltaQty === 0) {
    throw new ServiceError('Değişim miktarı 0 olamaz.', 400);
  }

  const nextQty = project.warehouseStockQty + input.deltaQty;
  if (nextQty < 0) {
    throw new ServiceError(
      `Atölye mamul stoğu yetersiz (Mevcut: ${project.warehouseStockQty} adet).`,
      400,
    );
  }

  const updated = await db.updateProjectStock(project.id, nextQty);
  await db.createProductStockTransaction({
    userId,
    projectId: project.id,
    type: input.type,
    deltaQty: input.deltaQty,
    balanceAfterQty: nextQty,
    unitPrice: input.unitPrice ?? null,
    note:
      input.note ?? (input.type === 'DIRECT_SALE' ? 'Doğrudan satış' : 'Manuel stok düzenleme'),
  });

  return { project: updated, balanceAfterQty: nextQty };
}

export async function deliverToPartner(
  db: ProductionPartnerDbClient,
  userId: string,
  partnerId: string,
  input: {
    deliveryDate?: string;
    status?: 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED';
    trackingCode?: string | null;
    recipientName?: string | null;
    billingMode?: PartnerTypeValue;
    items: Array<{
      projectId: string;
      quantity: number;
      shelfPrice?: number | null;
      commissionPct: number;
      agreedUnitPrice: number;
    }>;
    notes?: string | null;
  },
): Promise<{ id: string; billingMode: PartnerTypeValue; totalAgreedAmount: number }> {
  const partner = await db.findPartnerById(partnerId);
  if (!partner || partner.userId !== userId) {
    throw new ServiceError('Satış noktası bulunamadı.', 404);
  }
  if (input.items.length === 0) {
    throw new ServiceError('Teslimat için en az 1 parça seçilmelidir.', 400);
  }

  const status = input.status ?? 'DELIVERED';
  const billingMode = input.billingMode ?? partner.type;
  const now = new Date();
  const deliveryDate = input.deliveryDate ? new Date(input.deliveryDate) : now;

  const resolvedItems: Array<{
    projectId: string;
    projectNameSnapshot: string;
    quantity: number;
    shelfPrice?: number | null;
    commissionPct: number;
    agreedUnitPrice: number;
    unitCogsSnapshot: number;
  }> = [];

  let totalAgreedAmount = 0;

  for (const item of input.items) {
    const project = await db.findProjectById(item.projectId);
    if (!project || project.userId !== userId) {
      throw new ServiceError('Teslim edilmek istenen parça bulunamadı.', 404);
    }
    if (project.warehouseStockQty < item.quantity) {
      throw new ServiceError(
        `"${project.name}" için atölye mamul stoğu yetersiz (Mevcut: ${project.warehouseStockQty} adet, İstenen: ${item.quantity} adet).`,
        400,
      );
    }

    const nextWarehouseQty = project.warehouseStockQty - item.quantity;
    await db.updateProjectStock(project.id, nextWarehouseQty);
    await db.createProductStockTransaction({
      userId,
      projectId: project.id,
      partnerId: partner.id,
      type: 'PARTNER_DELIVERY',
      deltaQty: -item.quantity,
      balanceAfterQty: nextWarehouseQty,
      unitPrice: item.agreedUnitPrice,
      note:
        status === 'DELIVERED'
          ? `Teslimat: ${partner.name} (${item.quantity} adet)`
          : `Sevkiyat rezervasyonu (${status === 'PREPARING' ? 'Hazırlanıyor' : 'Yolda'}): ${partner.name}`,
    });

    if (status === 'DELIVERED') {
      const isWholesale = billingMode === 'WHOLESALE';
      await db.upsertPartnerStock({
        userId,
        partnerId: partner.id,
        projectId: project.id,
        quantityDelta: isWholesale ? 0 : item.quantity,
        deliveredDelta: item.quantity,
        soldDelta: isWholesale ? item.quantity : 0,
        returnedDelta: 0,
        lastAgreedUnitPrice: item.agreedUnitPrice,
        lastUnitCogs: project.calculatedCogs,
      });
    }

    totalAgreedAmount += item.quantity * item.agreedUnitPrice;
    resolvedItems.push({
      projectId: project.id,
      projectNameSnapshot: project.name,
      quantity: item.quantity,
      shelfPrice: item.shelfPrice ?? null,
      commissionPct: item.commissionPct,
      agreedUnitPrice: item.agreedUnitPrice,
      unitCogsSnapshot: project.calculatedCogs,
    });
  }

  return db.createDelivery({
    userId,
    partnerId: partner.id,
    status,
    deliveryDate,
    dispatchedAt: status === 'IN_TRANSIT' || status === 'DELIVERED' ? now : null,
    deliveredAt: status === 'DELIVERED' ? now : null,
    trackingCode: input.trackingCode ?? null,
    recipientName: input.recipientName ?? null,
    billingMode,
    totalAgreedAmount: Number(totalAgreedAmount.toFixed(2)),
    notes: input.notes ?? null,
    items: resolvedItems,
  });
}

export async function transitionDeliveryStatus(
  db: ProductionPartnerDbClient,
  userId: string,
  deliveryId: string,
  input: {
    nextStatus: 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
    trackingCode?: string | null;
    recipientName?: string | null;
    note?: string;
  },
): Promise<void> {
  if (!db.findDeliveryWithItems || !db.updateDeliveryStatus) {
    throw new ServiceError('Teslimat geçiş adaptörü tanımlı değil.', 500);
  }
  const delivery = await db.findDeliveryWithItems(deliveryId);
  if (!delivery || delivery.userId !== userId) {
    throw new ServiceError('Teslimat kaydı bulunamadı.', 404);
  }
  if (delivery.status === 'DELIVERED' || delivery.status === 'CANCELLED') {
    throw new ServiceError('Bu teslimat zaten sonlandı; durumu tekrar değiştirilemez.', 409);
  }

  const now = new Date();
  if (input.nextStatus === 'IN_TRANSIT') {
    await db.updateDeliveryStatus(delivery.id, {
      status: 'IN_TRANSIT',
      dispatchedAt: now,
      trackingCode: input.trackingCode ?? undefined,
      notes: input.note ?? undefined,
    });
    return;
  }

  if (input.nextStatus === 'CANCELLED') {
    for (const item of delivery.items) {
      if (!item.projectId) continue;
      const project = await db.findProjectById(item.projectId);
      if (!project || project.userId !== userId) continue;
      const restoredQty = project.warehouseStockQty + item.quantity;
      await db.updateProjectStock(project.id, restoredQty);
      await db.createProductStockTransaction({
        userId,
        projectId: project.id,
        partnerId: delivery.partnerId,
        type: 'PARTNER_RETURN',
        deltaQty: item.quantity,
        balanceAfterQty: restoredQty,
        note: input.note ?? 'İptal edilen teslimat stoğa iade edildi',
      });
    }
    await db.updateDeliveryStatus(delivery.id, {
      status: 'CANCELLED',
      notes: input.note ?? undefined,
    });
    return;
  }

  // DELIVERED: bayinin konsinye/toptan stoğuna işle
  const isWholesale = delivery.billingMode === 'WHOLESALE';
  for (const item of delivery.items) {
    if (!item.projectId) continue;
    await db.upsertPartnerStock({
      userId,
      partnerId: delivery.partnerId,
      projectId: item.projectId,
      quantityDelta: isWholesale ? 0 : item.quantity,
      deliveredDelta: item.quantity,
      soldDelta: isWholesale ? item.quantity : 0,
      returnedDelta: 0,
      lastAgreedUnitPrice: item.agreedUnitPrice,
      lastUnitCogs: item.unitCogsSnapshot,
    });
  }
  await db.updateDeliveryStatus(delivery.id, {
    status: 'DELIVERED',
    deliveredAt: now,
    recipientName: input.recipientName ?? undefined,
    trackingCode: input.trackingCode ?? undefined,
    notes: input.note ?? undefined,
  });
}

export async function recordPartnerSale(
  db: ProductionPartnerDbClient,
  userId: string,
  partnerId: string,
  input: {
    projectId: string;
    quantity: number;
    agreedUnitPrice: number;
    soldAt?: string;
    note?: string | null;
  },
): Promise<{ id: string; totalReceivable: number; estimatedProfit: number }> {
  const partner = await db.findPartnerById(partnerId);
  if (!partner || partner.userId !== userId) {
    throw new ServiceError('Satış noktası bulunamadı.', 404);
  }
  const project = await db.findProjectById(input.projectId);
  if (!project || project.userId !== userId) {
    throw new ServiceError('Parça bulunamadı.', 404);
  }
  const stock = await db.findPartnerStock(partner.id, project.id);
  if (!stock || stock.quantity < input.quantity) {
    throw new ServiceError(
      `Bayide "${project.name}" için yeterli stok yok (Mevcut: ${stock?.quantity ?? 0} adet).`,
      400,
    );
  }

  await db.upsertPartnerStock({
    userId,
    partnerId: partner.id,
    projectId: project.id,
    quantityDelta: -input.quantity,
    deliveredDelta: 0,
    soldDelta: input.quantity,
    returnedDelta: 0,
    lastAgreedUnitPrice: input.agreedUnitPrice,
    lastUnitCogs: stock.lastUnitCogs,
  });

  const totalReceivable = Number((input.quantity * input.agreedUnitPrice).toFixed(2));
  const estimatedProfit = Number(
    (input.quantity * (input.agreedUnitPrice - stock.lastUnitCogs)).toFixed(2),
  );

  return db.createSale({
    userId,
    partnerId: partner.id,
    projectId: project.id,
    projectNameSnapshot: project.name,
    quantity: input.quantity,
    agreedUnitPrice: input.agreedUnitPrice,
    unitCogsSnapshot: stock.lastUnitCogs,
    totalReceivable,
    estimatedProfit,
    soldAt: input.soldAt ? new Date(input.soldAt) : new Date(),
    note: input.note ?? null,
  });
}

export async function returnFromPartner(
  db: ProductionPartnerDbClient,
  userId: string,
  partnerId: string,
  input: {
    projectId: string;
    quantity: number;
    note?: string | null;
  },
): Promise<{ warehouseStockQty: number; partnerStockQty: number }> {
  const partner = await db.findPartnerById(partnerId);
  if (!partner || partner.userId !== userId) {
    throw new ServiceError('Satış noktası bulunamadı.', 404);
  }
  const project = await db.findProjectById(input.projectId);
  if (!project || project.userId !== userId) {
    throw new ServiceError('Parça bulunamadı.', 404);
  }
  const stock = await db.findPartnerStock(partner.id, project.id);
  if (!stock || stock.quantity < input.quantity) {
    throw new ServiceError(
      `Bayide iade alınabilecek yeterli stok yok (Mevcut: ${stock?.quantity ?? 0} adet).`,
      400,
    );
  }

  const updatedPartnerStock = await db.upsertPartnerStock({
    userId,
    partnerId: partner.id,
    projectId: project.id,
    quantityDelta: -input.quantity,
    deliveredDelta: 0,
    soldDelta: 0,
    returnedDelta: input.quantity,
    lastAgreedUnitPrice: stock.lastAgreedUnitPrice,
    lastUnitCogs: stock.lastUnitCogs,
  });

  const nextWarehouseQty = project.warehouseStockQty + input.quantity;
  await db.updateProjectStock(project.id, nextWarehouseQty);
  await db.createProductStockTransaction({
    userId,
    projectId: project.id,
    partnerId: partner.id,
    type: 'PARTNER_RETURN',
    deltaQty: input.quantity,
    balanceAfterQty: nextWarehouseQty,
    note: input.note ?? `Bayiden iade: ${partner.name}`,
  });

  return {
    warehouseStockQty: nextWarehouseQty,
    partnerStockQty: updatedPartnerStock.quantity,
  };
}

export async function recordPartnerPayment(
  db: ProductionPartnerDbClient,
  userId: string,
  partnerId: string,
  input: {
    amount: number;
    method: PaymentMethodValue;
    paidAt?: string;
    note?: string | null;
  },
): Promise<{ id: string; amount: number }> {
  const partner = await db.findPartnerById(partnerId);
  if (!partner || partner.userId !== userId) {
    throw new ServiceError('Satış noktası bulunamadı.', 404);
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new ServiceError('Tahsilat tutarı 0’dan büyük olmalıdır.', 400);
  }

  return db.createPayment({
    userId,
    partnerId: partner.id,
    amount: Number(input.amount.toFixed(2)),
    method: input.method,
    paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
    note: input.note ?? null,
  });
}
