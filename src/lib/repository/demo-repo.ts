import { createDemoSeed } from './demo-seed';
import type {
  AdjustSpoolInput,
  AmsUnitDTO,
  CreatePrinterInput,
  CreatePrintJobInput,
  CreateProjectInput,
  CreateSpoolInput,
  CreateSupplyInput,
  PrinterDTO,
  PrintJobDTO,
  ProjectDTO,
  QrQuickActionInput,
  SpoolDTO,
  SpoolStatus,
  SpoolTransactionDTO,
  SupplyItemDTO,
  UserSettingsDTO,
  WorkspaceRepository,
  WorkspaceSnapshot,
} from './types';

const STORAGE_KEY = 'layercost_demo_workspace_v1';

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function computeSpoolStatus(
  remainingGrams: number,
  spoolThreshold: number | null | undefined,
  globalThreshold: number,
  currentStatus?: SpoolStatus,
): SpoolStatus {
  if (currentStatus === 'ARCHIVED') return 'ARCHIVED';
  if (remainingGrams <= 0) return 'EMPTY';
  const threshold = spoolThreshold ?? globalThreshold;
  if (remainingGrams <= threshold) return 'LOW';
  return 'ACTIVE';
}

export interface DemoWorkspaceRepository extends WorkspaceRepository {
  resetDemo(): void;
}

export function createDemoRepository(): DemoWorkspaceRepository {
  let memoryState: WorkspaceSnapshot | null = null;
  let cachedRaw: string | null = null;

  const read = (): WorkspaceSnapshot => {
    if (typeof window === 'undefined') {
      if (!memoryState) memoryState = createDemoSeed();
      return memoryState;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw && raw === cachedRaw && memoryState) {
        return memoryState;
      }
      if (!raw) {
        const seed = createDemoSeed();
        const serialized = JSON.stringify(seed);
        window.localStorage.setItem(STORAGE_KEY, serialized);
        cachedRaw = serialized;
        memoryState = seed;
        return seed;
      }
      const parsed = JSON.parse(raw) as WorkspaceSnapshot;
      cachedRaw = raw;
      memoryState = parsed;
      return parsed;
    } catch {
      const seed = createDemoSeed();
      memoryState = seed;
      cachedRaw = null;
      return seed;
    }
  };

  const commit = (snapshot: WorkspaceSnapshot): void => {
    memoryState = snapshot;
    if (typeof window === 'undefined') return;
    try {
      const serialized = JSON.stringify(snapshot);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
    } catch {
      // Depolama kotası dolarsa bellekte devam et
    }
  };

  const buildPrinterUnits = (printerId: string, amsUnitCount: number): AmsUnitDTO[] => {
    const extId = createId('ams-ext');
    const units: AmsUnitDTO[] = [
      {
        id: extId,
        printerId,
        type: 'EXTERNAL',
        unitIndex: 0,
        name: 'Harici Makara',
        slotCount: 1,
        slots: [{ id: createId('slot'), amsUnitId: extId, slotIndex: 1, spoolId: null }],
      },
    ];

    for (let u = 1; u <= Math.min(4, Math.max(0, amsUnitCount)); u++) {
      const unitId = createId(`ams-${u}`);
      units.push({
        id: unitId,
        printerId,
        type: 'AMS' as const,
        unitIndex: u,
        name: `AMS ${u}`,
        slotCount: 4,
        slots: [1, 2, 3, 4].map((idx) => ({
          id: createId('slot'),
          amsUnitId: unitId,
          slotIndex: idx,
          spoolId: null,
        })),
      });
    }
    return units;
  };

  const applySpoolAdjustment = (
    snap: WorkspaceSnapshot,
    spool: SpoolDTO,
    input: AdjustSpoolInput,
  ): { spool: SpoolDTO; transaction: SpoolTransactionDTO } => {
    const previous = spool.remainingGrams;
    let targetBalance = previous;
    let txType: SpoolTransactionDTO['type'] = 'MANUAL_ADJUSTMENT';
    let note = input.note ?? null;

    if (input.mode === 'DELTA') {
      targetBalance = Math.max(0, previous + input.deltaGrams);
      txType = input.type ?? 'MANUAL_ADJUSTMENT';
    } else if (input.mode === 'WEIGH_IN') {
      const tare = input.tareWeightGrams ?? spool.tareWeightGrams ?? 0;
      if (input.tareWeightGrams !== undefined) {
        spool.tareWeightGrams = input.tareWeightGrams;
      }
      targetBalance = Math.max(0, input.grossScaleGrams - tare);
      txType = 'WEIGH_IN_SYNC';
      note =
        note ?? `Tartım senkronizasyonu (Brüt: ${input.grossScaleGrams} g, Dara: ${tare} g)`;
    } else if (input.mode === 'MARK_EMPTY') {
      targetBalance = 0;
      txType = 'MANUAL_ADJUSTMENT';
      note = note ?? 'Makara tükendi olarak işaretlendi';
    }

    const actualDelta = targetBalance - previous;
    spool.remainingGrams = targetBalance;
    spool.status = computeSpoolStatus(
      targetBalance,
      spool.lowStockThresholdGrams,
      snap.settings.lowStockThresholdGrams,
      spool.status === 'ARCHIVED' ? 'ACTIVE' : spool.status,
    );
    spool.updatedAt = new Date().toISOString();

    const transaction: SpoolTransactionDTO = {
      id: createId('tx'),
      spoolId: spool.id,
      printJobId: null,
      reversedTransactionId: null,
      type: txType,
      deltaGrams: actualDelta,
      balanceAfterGrams: targetBalance,
      note,
      createdAt: new Date().toISOString(),
    };
    snap.transactions.unshift(transaction);

    return { spool: { ...spool }, transaction };
  };

  return {
    resetDemo(): void {
      const seed = createDemoSeed();
      commit(seed);
    },

    async getSettings(): Promise<UserSettingsDTO> {
      return { ...read().settings };
    },

    async updateSettings(patch): Promise<UserSettingsDTO> {
      const snap = read();
      snap.settings = { ...snap.settings, ...patch };
      if (patch.lowStockThresholdGrams !== undefined) {
        for (const spool of snap.spools) {
          spool.status = computeSpoolStatus(
            spool.remainingGrams,
            spool.lowStockThresholdGrams,
            snap.settings.lowStockThresholdGrams,
            spool.status,
          );
        }
      }
      commit(snap);
      return { ...snap.settings };
    },

    async listPrinters(): Promise<PrinterDTO[]> {
      return structuredClone(read().printers);
    },

    async createPrinter(input: CreatePrinterInput): Promise<PrinterDTO> {
      const snap = read();
      const id = createId('printer');
      if (input.isDefault) {
        for (const p of snap.printers) p.isDefault = false;
      }
      const created: PrinterDTO = {
        id,
        name: input.name,
        brand: input.brand,
        modelId: input.modelId ?? null,
        nozzleDiameterMm: input.nozzleDiameterMm,
        powerWatts: input.powerWatts,
        purchasePrice: input.purchasePrice,
        lifespanHours: input.lifespanHours,
        maintenancePerHour: input.maintenancePerHour,
        isDefault: input.isDefault ?? snap.printers.length === 0,
        amsUnits: buildPrinterUnits(id, input.amsUnitCount),
      };
      snap.printers.push(created);
      commit(snap);
      return structuredClone(created);
    },

    async updatePrinter(id: string, patch): Promise<PrinterDTO> {
      const snap = read();
      const printer = snap.printers.find((p) => p.id === id);
      if (!printer) throw new Error('Yazıcı bulunamadı.');
      if (patch.isDefault) {
        for (const p of snap.printers) p.isDefault = false;
      }
      Object.assign(printer, {
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.brand !== undefined ? { brand: patch.brand } : {}),
        ...(patch.modelId !== undefined ? { modelId: patch.modelId } : {}),
        ...(patch.nozzleDiameterMm !== undefined
          ? { nozzleDiameterMm: patch.nozzleDiameterMm }
          : {}),
        ...(patch.powerWatts !== undefined ? { powerWatts: patch.powerWatts } : {}),
        ...(patch.purchasePrice !== undefined ? { purchasePrice: patch.purchasePrice } : {}),
        ...(patch.lifespanHours !== undefined ? { lifespanHours: patch.lifespanHours } : {}),
        ...(patch.maintenancePerHour !== undefined
          ? { maintenancePerHour: patch.maintenancePerHour }
          : {}),
        ...(patch.isDefault !== undefined ? { isDefault: patch.isDefault } : {}),
      });
      if (patch.amsUnitCount !== undefined) {
        const external = printer.amsUnits.find((u) => u.type === 'EXTERNAL');
        const currentAms = printer.amsUnits.filter((u) => u.type === 'AMS');
        const desired = Math.min(4, Math.max(0, patch.amsUnitCount));
        if (desired > currentAms.length) {
          for (let idx = currentAms.length + 1; idx <= desired; idx++) {
            const unitId = createId(`ams-${idx}`);
            currentAms.push({
              id: unitId,
              printerId: printer.id,
              type: 'AMS',
              unitIndex: idx,
              name: `AMS ${idx}`,
              slotCount: 4,
              slots: [1, 2, 3, 4].map((slotIndex) => ({
                id: createId('slot'),
                amsUnitId: unitId,
                slotIndex,
                spoolId: null,
              })),
            });
          }
        } else if (desired < currentAms.length) {
          currentAms.length = desired;
        }
        printer.amsUnits = external ? [external, ...currentAms] : currentAms;
      }
      commit(snap);
      return structuredClone(printer);
    },

    async deletePrinter(id: string): Promise<void> {
      const snap = read();
      snap.printers = snap.printers.filter((p) => p.id !== id);
      commit(snap);
    },

    async assignAmsSlot(slotId: string, spoolId: string | null): Promise<PrinterDTO[]> {
      const snap = read();
      let targetSlot = null;
      for (const printer of snap.printers) {
        for (const unit of printer.amsUnits) {
          const found = unit.slots.find((s) => s.id === slotId);
          if (found) targetSlot = found;
          if (spoolId) {
            for (const s of unit.slots) {
              if (s.spoolId === spoolId) s.spoolId = null;
            }
          }
        }
      }
      if (!targetSlot) throw new Error('AMS slotu bulunamadı.');
      targetSlot.spoolId = spoolId;
      commit(snap);
      return structuredClone(snap.printers);
    },

    async listSpools(): Promise<SpoolDTO[]> {
      return structuredClone(read().spools);
    },

    async getSpoolDetail(id: string) {
      const snap = read();
      const spool = snap.spools.find((s) => s.id === id);
      if (!spool) throw new Error('Makara bulunamadı.');
      const transactions = snap.transactions
        .filter((t) => t.spoolId === id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { spool: structuredClone(spool), transactions: structuredClone(transactions) };
    },

    async getSpoolByQr(qrToken: string): Promise<SpoolDTO> {
      const spool = read().spools.find((s) => s.qrToken === qrToken);
      if (!spool) throw new Error('Bu QR koda ait makara bulunamadı.');
      return structuredClone(spool);
    },

    async createSpool(input: CreateSpoolInput): Promise<SpoolDTO> {
      const snap = read();
      const now = new Date().toISOString();
      const id = createId('spool');
      const status = computeSpoolStatus(
        input.remainingGrams,
        input.lowStockThresholdGrams,
        snap.settings.lowStockThresholdGrams,
      );
      const spool: SpoolDTO = {
        id,
        qrToken: `LC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        brand: input.brand,
        name: input.name,
        material: input.material,
        subtype: input.subtype ?? null,
        colorHex: input.colorHex.toUpperCase(),
        colorName: input.colorName ?? null,
        diameterMm: input.diameterMm ?? 1.75,
        initialWeightGrams: input.initialWeightGrams,
        remainingGrams: input.remainingGrams,
        tareWeightGrams: input.tareWeightGrams ?? null,
        purchasePrice: input.purchasePrice,
        lowStockThresholdGrams: input.lowStockThresholdGrams ?? null,
        status,
        notes: input.notes ?? null,
        createdAt: now,
        updatedAt: now,
      };
      snap.spools.unshift(spool);
      snap.transactions.unshift({
        id: createId('tx'),
        spoolId: id,
        printJobId: null,
        reversedTransactionId: null,
        type: 'INITIAL',
        deltaGrams: input.remainingGrams,
        balanceAfterGrams: input.remainingGrams,
        note: 'İlk stok kaydı',
        createdAt: now,
      });
      commit(snap);
      return structuredClone(spool);
    },

    async updateSpool(id: string, patch: Partial<SpoolDTO>): Promise<SpoolDTO> {
      const snap = read();
      const spool = snap.spools.find((s) => s.id === id);
      if (!spool) throw new Error('Makara bulunamadı.');
      Object.assign(spool, patch, { updatedAt: new Date().toISOString() });
      if (patch.status === undefined) {
        spool.status = computeSpoolStatus(
          spool.remainingGrams,
          spool.lowStockThresholdGrams,
          snap.settings.lowStockThresholdGrams,
          spool.status,
        );
      }
      commit(snap);
      return structuredClone(spool);
    },

    async deleteSpool(id: string): Promise<void> {
      const snap = read();
      const spool = snap.spools.find((s) => s.id === id);
      if (!spool) throw new Error('Makara bulunamadı.');
      spool.status = 'ARCHIVED';
      spool.updatedAt = new Date().toISOString();
      for (const printer of snap.printers) {
        for (const unit of printer.amsUnits) {
          for (const slot of unit.slots) {
            if (slot.spoolId === id) slot.spoolId = null;
          }
        }
      }
      commit(snap);
    },

    async adjustSpool(id: string, input: AdjustSpoolInput) {
      const snap = read();
      const spool = snap.spools.find((s) => s.id === id);
      if (!spool) throw new Error('Makara bulunamadı.');
      const result = applySpoolAdjustment(snap, spool, input);
      commit(snap);
      return result;
    },

    async qrQuickAction(qrToken: string, input: QrQuickActionInput) {
      const snap = read();
      const spool = snap.spools.find((s) => s.qrToken === qrToken);
      if (!spool) throw new Error('Bu QR koda ait makara bulunamadı.');

      if (input.action === 'ASSIGN_AMS') {
        let targetSlot = null;
        for (const printer of snap.printers) {
          for (const unit of printer.amsUnits) {
            const found = unit.slots.find((s) => s.id === input.slotId);
            if (found) targetSlot = found;
            for (const s of unit.slots) {
              if (s.spoolId === spool.id) s.spoolId = null;
            }
          }
        }
        if (!targetSlot) throw new Error('AMS slotu bulunamadı.');
        targetSlot.spoolId = spool.id;
        commit(snap);
        return { spool: structuredClone(spool), printers: structuredClone(snap.printers) };
      }

      if (input.action === 'DEDUCT') {
        const res = applySpoolAdjustment(snap, spool, {
          mode: 'DELTA',
          deltaGrams: -Math.abs(input.grams),
          type: 'QR_QUICK_DEDUCT',
          note: input.note ?? 'QR mobil hızlı düşüm',
        });
        commit(snap);
        return { spool: res.spool };
      }

      if (input.action === 'WEIGH_IN') {
        const res = applySpoolAdjustment(snap, spool, {
          mode: 'WEIGH_IN',
          grossScaleGrams: input.grossScaleGrams,
          tareWeightGrams: input.tareWeightGrams,
          note: input.note,
        });
        commit(snap);
        return { spool: res.spool };
      }

      const res = applySpoolAdjustment(snap, spool, {
        mode: 'MARK_EMPTY',
        note: input.note,
      });
      commit(snap);
      return { spool: res.spool };
    },

    async listSupplies(): Promise<SupplyItemDTO[]> {
      return structuredClone(read().supplies);
    },

    async createSupply(input: CreateSupplyInput): Promise<SupplyItemDTO> {
      const snap = read();
      const item: SupplyItemDTO = {
        id: createId('sup'),
        name: input.name,
        category: input.category,
        unitCost: input.unitCost,
        unitLabel: input.unitLabel,
        supplierUrl: input.supplierUrl ?? null,
      };
      snap.supplies.unshift(item);
      commit(snap);
      return structuredClone(item);
    },

    async updateSupply(id: string, patch: Partial<CreateSupplyInput>): Promise<SupplyItemDTO> {
      const snap = read();
      const item = snap.supplies.find((s) => s.id === id);
      if (!item) throw new Error('Donanım kalemi bulunamadı.');
      Object.assign(item, patch);
      commit(snap);
      return structuredClone(item);
    },

    async deleteSupply(id: string): Promise<void> {
      const snap = read();
      snap.supplies = snap.supplies.filter((s) => s.id !== id);
      commit(snap);
    },

    async listProjects(): Promise<ProjectDTO[]> {
      return structuredClone(
        [...read().projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
    },

    async getProject(id: string): Promise<ProjectDTO> {
      const project = read().projects.find((p) => p.id === id);
      if (!project) throw new Error('Proje bulunamadı.');
      return structuredClone(project);
    },

    async createProject(input: CreateProjectInput): Promise<ProjectDTO> {
      const snap = read();
      const now = new Date().toISOString();
      const project: ProjectDTO = {
        id: createId('proj'),
        printerId: input.printerId ?? null,
        name: input.name,
        description: input.description ?? null,
        sourceFileName: input.sourceFileName ?? null,
        sourceFileType: input.sourceFileType,
        selectedPlateIndex: input.selectedPlateIndex,
        plateCount: input.plateCount,
        plateName: input.plateName ?? null,
        slicerPrinterModelId: input.slicerPrinterModelId ?? null,
        nozzleDiameterMm: input.nozzleDiameterMm ?? null,
        thumbnailDataUrl: input.thumbnailDataUrl ?? null,
        printTimeSeconds: input.printTimeSeconds,
        totalWeightGrams: input.totalWeightGrams,
        flushWeightGrams: input.flushWeightGrams,
        failureRatePct: input.failureRatePct,
        laborMinutes: input.laborMinutes,
        hourlyLaborRate: input.hourlyLaborRate,
        electricityRatePerKwh: input.electricityRatePerKwh,
        targetProfitMarginPct: input.targetProfitMarginPct,
        marketplaceFeePct: input.marketplaceFeePct,
        vatPct: input.vatPct,
        marketplaceFeeOnGross: input.marketplaceFeeOnGross,
        calculatedCogs: input.calculatedCogs,
        suggestedRetailPrice: input.suggestedRetailPrice,
        estimatedNetProfit: input.estimatedNetProfit,
        filaments: input.filaments.map((f) => ({ ...f, id: createId('pf') })),
        bomItems: input.bomItems.map((b) => ({ ...b, id: createId('bom') })),
        createdAt: now,
        updatedAt: now,
      };
      snap.projects.unshift(project);
      commit(snap);
      return structuredClone(project);
    },

    async updateProject(id: string, patch: Partial<CreateProjectInput>): Promise<ProjectDTO> {
      const snap = read();
      const project = snap.projects.find((p) => p.id === id);
      if (!project) throw new Error('Proje bulunamadı.');
      Object.assign(project, patch, { updatedAt: new Date().toISOString() });
      commit(snap);
      return structuredClone(project);
    },

    async deleteProject(id: string): Promise<void> {
      const snap = read();
      snap.projects = snap.projects.filter((p) => p.id !== id);
      commit(snap);
    },

    async listJobs(): Promise<PrintJobDTO[]> {
      return structuredClone(
        [...read().jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    },

    async createJob(input: CreatePrintJobInput): Promise<PrintJobDTO> {
      const snap = read();
      const now = new Date().toISOString();
      const jobId = createId('job');
      const shouldDeduct = input.status === 'COMPLETED' || input.status === 'FAILED';
      const factor = input.status === 'FAILED' ? (input.failureCompletionPct ?? 100) / 100 : 1;

      const spoolUsages = [];
      let totalDeductedGrams = 0;

      for (const fil of input.filaments) {
        const planned = Math.max(0, Math.round(fil.plannedGrams * input.quantity));
        const desiredDeduction = shouldDeduct ? Math.round(planned * factor) : 0;
        let actualDeducted = 0;

        if (shouldDeduct && desiredDeduction > 0 && fil.spoolId) {
          const spool = snap.spools.find((s) => s.id === fil.spoolId);
          if (spool) {
            const before = spool.remainingGrams;
            const after = Math.max(0, before - desiredDeduction);
            actualDeducted = before - after;
            spool.remainingGrams = after;
            spool.status = computeSpoolStatus(
              after,
              spool.lowStockThresholdGrams,
              snap.settings.lowStockThresholdGrams,
              spool.status,
            );
            spool.updatedAt = now;

            if (actualDeducted > 0) {
              snap.transactions.unshift({
                id: createId('tx'),
                spoolId: spool.id,
                printJobId: jobId,
                reversedTransactionId: null,
                type: 'PRINT_DEDUCTION',
                deltaGrams: -actualDeducted,
                balanceAfterGrams: after,
                note:
                  input.status === 'FAILED'
                    ? `Baskı (Hatalı %${input.failureCompletionPct ?? 100}): ${input.title}`
                    : `Baskı: ${input.title}`,
                createdAt: now,
              });
            }
          }
        }

        totalDeductedGrams += actualDeducted;
        spoolUsages.push({
          id: createId('ju'),
          spoolId: fil.spoolId ?? null,
          spoolNameSnapshot: fil.spoolNameSnapshot,
          plannedGrams: planned,
          deductedGrams: actualDeducted,
          unitCostPerGram: fil.unitCostPerGram,
        });
      }

      const job: PrintJobDTO = {
        id: jobId,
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
        revertedAt: null,
        notes: input.notes ?? null,
        createdAt: now,
        spoolUsages,
      };
      snap.jobs.unshift(job);
      commit(snap);
      return structuredClone(job);
    },

    async revertJob(jobId: string): Promise<PrintJobDTO> {
      const snap = read();
      const job = snap.jobs.find((j) => j.id === jobId);
      if (!job) throw new Error('Baskı kaydı bulunamadı.');
      if (job.revertedAt) throw new Error('Bu baskı kaydının stok düşümü zaten geri alındı.');

      const now = new Date().toISOString();
      const deductionTxs = snap.transactions.filter(
        (t) => t.printJobId === jobId && t.type === 'PRINT_DEDUCTION',
      );

      for (const tx of deductionTxs) {
        const spool = snap.spools.find((s) => s.id === tx.spoolId);
        if (!spool) continue;
        const restoreAmount = Math.abs(tx.deltaGrams);
        const after = spool.remainingGrams + restoreAmount;
        spool.remainingGrams = after;
        spool.status = computeSpoolStatus(
          after,
          spool.lowStockThresholdGrams,
          snap.settings.lowStockThresholdGrams,
          spool.status,
        );
        spool.updatedAt = now;

        snap.transactions.unshift({
          id: createId('tx'),
          spoolId: spool.id,
          printJobId: jobId,
          reversedTransactionId: tx.id,
          type: 'REVERSAL',
          deltaGrams: restoreAmount,
          balanceAfterGrams: after,
          note: `İade: ${job.title}`,
          createdAt: now,
        });
      }

      job.revertedAt = now;
      commit(snap);
      return structuredClone(job);
    },
  };
}
