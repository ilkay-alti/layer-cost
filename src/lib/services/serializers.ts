import type {
  AmsSlot,
  AmsUnit,
  PartnerDelivery,
  PartnerDeliveryItem,
  PartnerPayment,
  PartnerProductStock,
  PartnerSale,
  Printer,
  PrintJob,
  PrintJobSpoolUsage,
  ProductStockTransaction,
  Project,
  ProjectBomItem,
  ProjectFilament,
  ProjectGroup,
  SalesPartner,
  Spool,
  SpoolTransaction,
  SupplyItem,
  UserSettings,
} from '@prisma/client';
import type {
  PartnerDeliveryDTO,
  PartnerPaymentDTO,
  PartnerProductStockDTO,
  PartnerSaleDTO,
  PrinterDTO,
  PrintJobDTO,
  ProductStockTransactionDTO,
  ProjectDTO,
  ProjectGroupDTO,
  SalesPartnerDTO,
  SpoolDTO,
  SpoolTransactionDTO,
  SupplyItemDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { computePartnerSummary } from './production-partner-service';

export function serializeSettings(s: UserSettings): UserSettingsDTO {
  return {
    currency: s.currency,
    electricityRatePerKwh: Number(s.electricityRatePerKwh),
    hourlyLaborRate: Number(s.hourlyLaborRate),
    defaultFailureRatePct: Number(s.defaultFailureRatePct),
    defaultProfitMarginPct: Number(s.defaultProfitMarginPct),
    defaultMarketplaceFeePct: Number(s.defaultMarketplaceFeePct),
    defaultVatPct: Number(s.defaultVatPct),
    marketplaceFeeOnGross: s.marketplaceFeeOnGross,
    lowStockThresholdGrams: s.lowStockThresholdGrams,
    catalogEnabled: s.catalogEnabled,
    catalogSlug: s.catalogSlug,
    catalogTitle: s.catalogTitle,
    catalogSubtitle: s.catalogSubtitle,
    catalogWhatsapp: s.catalogWhatsapp,
    catalogShowPrices: s.catalogShowPrices,
    catalogShowStockBadge: s.catalogShowStockBadge,
  };
}

export function serializeProjectGroup(
  group: ProjectGroup & { _count?: { projects: number } },
): ProjectGroupDTO {
  return {
    id: group.id,
    name: group.name,
    slug: group.slug,
    description: group.description,
    colorHex: group.colorHex,
    sortOrder: group.sortOrder,
    ...(group._count ? { projectCount: group._count.projects } : {}),
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
  };
}

export function serializePrinter(
  printer: Printer & { amsUnits: Array<AmsUnit & { slots: AmsSlot[] }> },
): PrinterDTO {
  return {
    id: printer.id,
    name: printer.name,
    brand: printer.brand,
    modelId: printer.modelId,
    nozzleDiameterMm: Number(printer.nozzleDiameterMm),
    powerWatts: printer.powerWatts,
    purchasePrice: Number(printer.purchasePrice),
    lifespanHours: printer.lifespanHours,
    maintenancePerHour: Number(printer.maintenancePerHour),
    isDefault: printer.isDefault,
    amsUnits: [...printer.amsUnits]
      .sort((a, b) => a.unitIndex - b.unitIndex)
      .map((u) => ({
        id: u.id,
        printerId: u.printerId,
        type: u.type,
        unitIndex: u.unitIndex,
        name: u.name,
        slotCount: u.slotCount,
        slots: [...u.slots]
          .sort((a, b) => a.slotIndex - b.slotIndex)
          .map((s) => ({
            id: s.id,
            amsUnitId: s.amsUnitId,
            slotIndex: s.slotIndex,
            spoolId: s.spoolId,
          })),
      })),
  };
}

export function serializeSpool(spool: Spool): SpoolDTO {
  return {
    id: spool.id,
    qrToken: spool.qrToken,
    brand: spool.brand,
    name: spool.name,
    material: spool.material,
    subtype: spool.subtype,
    colorHex: spool.colorHex,
    colorName: spool.colorName,
    diameterMm: Number(spool.diameterMm),
    initialWeightGrams: spool.initialWeightGrams,
    remainingGrams: spool.remainingGrams,
    tareWeightGrams: spool.tareWeightGrams,
    purchasePrice: Number(spool.purchasePrice),
    lowStockThresholdGrams: spool.lowStockThresholdGrams,
    status: spool.status,
    notes: spool.notes,
    createdAt: spool.createdAt.toISOString(),
    updatedAt: spool.updatedAt.toISOString(),
  };
}

export function serializeTransaction(tx: SpoolTransaction): SpoolTransactionDTO {
  return {
    id: tx.id,
    spoolId: tx.spoolId,
    printJobId: tx.printJobId,
    reversedTransactionId: tx.reversedTransactionId,
    type: tx.type,
    deltaGrams: tx.deltaGrams,
    balanceAfterGrams: tx.balanceAfterGrams,
    note: tx.note,
    createdAt: tx.createdAt.toISOString(),
  };
}

export function serializeSupply(item: SupplyItem): SupplyItemDTO {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    unitCost: Number(item.unitCost),
    unitLabel: item.unitLabel,
    supplierUrl: item.supplierUrl,
  };
}

export function serializeProject(
  project: Project & {
    filaments: ProjectFilament[];
    bomItems: ProjectBomItem[];
    group?: ProjectGroup | null;
  },
): ProjectDTO {
  return {
    id: project.id,
    printerId: project.printerId,
    groupId: project.groupId,
    group: project.group
      ? {
          id: project.group.id,
          name: project.group.name,
          slug: project.group.slug,
          colorHex: project.group.colorHex,
        }
      : null,
    qrToken: project.qrToken,
    sku: project.sku,
    warehouseStockQty: project.warehouseStockQty,
    minStockQty: project.minStockQty,
    name: project.name,
    description: project.description,
    tags: project.tags ?? [],
    isCatalogVisible: project.isCatalogVisible,
    catalogPrice: project.catalogPrice !== null ? Number(project.catalogPrice) : null,
    catalogDescription: project.catalogDescription,
    sourceFileName: project.sourceFileName,
    sourceFileType: project.sourceFileType,
    selectedPlateIndex: project.selectedPlateIndex,
    plateCount: project.plateCount,
    plateName: project.plateName,
    slicerPrinterModelId: project.slicerPrinterModelId,
    nozzleDiameterMm: project.nozzleDiameterMm ? Number(project.nozzleDiameterMm) : null,
    thumbnailDataUrl: project.thumbnailDataUrl,
    printTimeSeconds: project.printTimeSeconds,
    totalWeightGrams: Number(project.totalWeightGrams),
    flushWeightGrams: Number(project.flushWeightGrams),
    failureRatePct: Number(project.failureRatePct),
    laborMinutes: project.laborMinutes,
    hourlyLaborRate: Number(project.hourlyLaborRate),
    electricityRatePerKwh: Number(project.electricityRatePerKwh),
    targetProfitMarginPct: Number(project.targetProfitMarginPct),
    marketplaceFeePct: Number(project.marketplaceFeePct),
    vatPct: Number(project.vatPct),
    marketplaceFeeOnGross: project.marketplaceFeeOnGross,
    calculatedCogs: Number(project.calculatedCogs),
    suggestedRetailPrice: Number(project.suggestedRetailPrice),
    estimatedNetProfit: Number(project.estimatedNetProfit),
    filaments: project.filaments.map((f) => ({
      id: f.id,
      spoolId: f.spoolId,
      slotIndex: f.slotIndex,
      material: f.material,
      colorHex: f.colorHex,
      modelGrams: Number(f.modelGrams),
      flushGrams: Number(f.flushGrams),
      fallbackPricePerKg: Number(f.fallbackPricePerKg),
    })),
    bomItems: project.bomItems.map((b) => ({
      id: b.id,
      supplyItemId: b.supplyItemId,
      name: b.name,
      category: b.category,
      quantity: Number(b.quantity),
      unitCost: Number(b.unitCost),
    })),
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export function serializeJob(
  job: PrintJob & { spoolUsages: PrintJobSpoolUsage[] },
): PrintJobDTO {
  return {
    id: job.id,
    projectId: job.projectId,
    printerId: job.printerId,
    title: job.title,
    status: job.status,
    quantity: job.quantity,
    failureCompletionPct: job.failureCompletionPct,
    actualPrintTimeSeconds: job.actualPrintTimeSeconds,
    totalDeductedGrams: job.totalDeductedGrams,
    realizedCogs: Number(job.realizedCogs),
    salePrice: job.salePrice ? Number(job.salePrice) : null,
    stockDeducted: job.stockDeducted,
    productStockAdded: job.productStockAdded,
    revertedAt: job.revertedAt ? job.revertedAt.toISOString() : null,
    notes: job.notes,
    startedAt: job.startedAt ? job.startedAt.toISOString() : null,
    completedAt: job.completedAt ? job.completedAt.toISOString() : null,
    createdAt: job.createdAt.toISOString(),
    spoolUsages: job.spoolUsages.map((u) => ({
      id: u.id,
      spoolId: u.spoolId,
      spoolNameSnapshot: u.spoolNameSnapshot,
      plannedGrams: u.plannedGrams,
      deductedGrams: u.deductedGrams,
      unitCostPerGram: Number(u.unitCostPerGram),
    })),
  };
}

export function serializeProductStockTx(
  tx: ProductStockTransaction,
): ProductStockTransactionDTO {
  return {
    id: tx.id,
    projectId: tx.projectId,
    printJobId: tx.printJobId,
    partnerId: tx.partnerId,
    type: tx.type,
    deltaQty: tx.deltaQty,
    balanceAfterQty: tx.balanceAfterQty,
    unitPrice: tx.unitPrice ? Number(tx.unitPrice) : null,
    note: tx.note,
    createdAt: tx.createdAt.toISOString(),
  };
}

export function serializePartnerDelivery(
  d: PartnerDelivery & { items: PartnerDeliveryItem[]; partner?: { name: string } | null },
): PartnerDeliveryDTO {
  return {
    id: d.id,
    partnerId: d.partnerId,
    partnerName: d.partner?.name,
    status: d.status,
    deliveryDate: d.deliveryDate.toISOString(),
    dispatchedAt: d.dispatchedAt ? d.dispatchedAt.toISOString() : null,
    deliveredAt: d.deliveredAt ? d.deliveredAt.toISOString() : null,
    trackingCode: d.trackingCode,
    recipientName: d.recipientName,
    billingMode: d.billingMode,
    totalAgreedAmount: Number(d.totalAgreedAmount),
    notes: d.notes,
    createdAt: d.createdAt.toISOString(),
    items: d.items.map((item) => ({
      id: item.id,
      projectId: item.projectId,
      projectNameSnapshot: item.projectNameSnapshot,
      quantity: item.quantity,
      shelfPrice: item.shelfPrice ? Number(item.shelfPrice) : null,
      commissionPct: Number(item.commissionPct),
      agreedUnitPrice: Number(item.agreedUnitPrice),
      unitCogsSnapshot: Number(item.unitCogsSnapshot),
    })),
  };
}

export function serializePartnerSale(s: PartnerSale): PartnerSaleDTO {
  return {
    id: s.id,
    partnerId: s.partnerId,
    projectId: s.projectId,
    projectNameSnapshot: s.projectNameSnapshot,
    quantity: s.quantity,
    agreedUnitPrice: Number(s.agreedUnitPrice),
    unitCogsSnapshot: Number(s.unitCogsSnapshot),
    totalReceivable: Number(s.totalReceivable),
    estimatedProfit: Number(s.estimatedProfit),
    soldAt: s.soldAt.toISOString(),
    note: s.note,
    createdAt: s.createdAt.toISOString(),
  };
}

export function serializePartnerPayment(p: PartnerPayment): PartnerPaymentDTO {
  return {
    id: p.id,
    partnerId: p.partnerId,
    amount: Number(p.amount),
    method: p.method,
    paidAt: p.paidAt.toISOString(),
    note: p.note,
    createdAt: p.createdAt.toISOString(),
  };
}

export function serializePartnerStock(
  s: PartnerProductStock & { project?: { name: string } | null },
): PartnerProductStockDTO {
  return {
    id: s.id,
    partnerId: s.partnerId,
    projectId: s.projectId,
    projectName: s.project?.name ?? 'Parça',
    quantity: s.quantity,
    deliveredTotalQty: s.deliveredTotalQty,
    soldTotalQty: s.soldTotalQty,
    returnedTotalQty: s.returnedTotalQty,
    lastAgreedUnitPrice: Number(s.lastAgreedUnitPrice),
    lastUnitCogs: Number(s.lastUnitCogs),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export function serializePartnerWithSummary(
  partner: SalesPartner & {
    deliveries: PartnerDelivery[];
    sales: PartnerSale[];
    payments: PartnerPayment[];
    stocks: PartnerProductStock[];
  },
): SalesPartnerDTO {
  const summary = computePartnerSummary(
    partner.deliveries.map((d) => ({
      status: d.status,
      billingMode: d.billingMode,
      totalAgreedAmount: Number(d.totalAgreedAmount),
    })),
    partner.sales.map((s) => ({
      totalReceivable: Number(s.totalReceivable),
      estimatedProfit: Number(s.estimatedProfit),
    })),
    partner.payments.map((p) => ({ amount: Number(p.amount) })),
    partner.stocks.map((st) => ({
      quantity: st.quantity,
      deliveredTotalQty: st.deliveredTotalQty,
      soldTotalQty: st.soldTotalQty,
      returnedTotalQty: st.returnedTotalQty,
      lastAgreedUnitPrice: Number(st.lastAgreedUnitPrice),
      lastUnitCogs: Number(st.lastUnitCogs),
    })),
  );

  return {
    id: partner.id,
    name: partner.name,
    type: partner.type,
    contactName: partner.contactName,
    phone: partner.phone,
    location: partner.location,
    defaultCommissionPct: Number(partner.defaultCommissionPct),
    notes: partner.notes,
    isActive: partner.isActive,
    createdAt: partner.createdAt.toISOString(),
    summary,
  };
}
