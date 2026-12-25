import type {
  AmsSlot,
  AmsUnit,
  Printer,
  PrintJob,
  PrintJobSpoolUsage,
  Project,
  ProjectBomItem,
  ProjectFilament,
  Spool,
  SpoolTransaction,
  SupplyItem,
  UserSettings,
} from '@prisma/client';
import type {
  PrinterDTO,
  PrintJobDTO,
  ProjectDTO,
  SpoolDTO,
  SpoolTransactionDTO,
  SupplyItemDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';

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
  project: Project & { filaments: ProjectFilament[]; bomItems: ProjectBomItem[] },
): ProjectDTO {
  return {
    id: project.id,
    printerId: project.printerId,
    name: project.name,
    description: project.description,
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
    revertedAt: job.revertedAt ? job.revertedAt.toISOString() : null,
    notes: job.notes,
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
