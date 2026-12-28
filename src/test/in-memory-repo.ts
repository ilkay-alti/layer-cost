import { normalizeTags, slugifyTurkish } from '@/lib/catalog/tags';
import { computePartnerSummary } from '@/lib/services/production-partner-service';
import { createTestSeed } from './fixtures';
import { computeSpoolStatus } from '@/lib/warehouse/spool-status';
import type {
  AdjustProductStockInput,
  AdjustSpoolInput,
  AmsUnitDTO,
  CreatePartnerDeliveryInput,
  CreatePartnerInput,
  CreatePrinterInput,
  CreatePrintJobInput,
  CreateProjectGroupInput,
  CreateProjectInput,
  CreateSpoolInput,
  CreateSupplyInput,
  DashboardDatasetDTO,
  FinanceDatasetDTO,
  PartnerDeliveryDTO,
  PartnerDetailDTO,
  PartQrPayloadDTO,
  PrinterDTO,
  PrintJobDTO,
  ProductStockTransactionDTO,
  ProjectDTO,
  ProjectGroupDTO,
  QrQuickActionInput,
  RecordPartnerPaymentInput,
  RecordPartnerSaleInput,
  ReturnPartnerStockInput,
  SalesPartnerDTO,
  SpoolDTO,
  SpoolTransactionDTO,
  SupplyItemDTO,
  TransitionDeliveryInput,
  TransitionPrintJobInput,
  UserSettingsDTO,
  WorkspaceRepository,
  WorkspaceSnapshot,
} from '@/lib/repository/types';

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createInMemoryRepository(): WorkspaceRepository {
  let memoryState: WorkspaceSnapshot = createTestSeed();

  const read = (): WorkspaceSnapshot => memoryState;

  const commit = (snapshot: WorkspaceSnapshot): void => {
    memoryState = snapshot;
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
      return read().spools.map((s) => ({ ...s }));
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
      return read().supplies.map((s) => ({ ...s }));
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

    async listProjectGroups(): Promise<ProjectGroupDTO[]> {
      const snap = read();
      const groups = snap.projectGroups ?? [];
      return structuredClone(
        [...groups]
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'tr-TR'))
          .map((g) => ({
            ...g,
            projectCount: snap.projects.filter((p) => p.groupId === g.id).length,
          })),
      );
    },

    async createProjectGroup(input: CreateProjectGroupInput): Promise<ProjectGroupDTO> {
      const snap = read();
      const groups = snap.projectGroups ?? [];
      const duplicate = groups.find(
        (g) =>
          g.name.toLocaleLowerCase('tr-TR') === input.name.trim().toLocaleLowerCase('tr-TR'),
      );
      if (duplicate) throw new Error('Bu isimde bir grup zaten mevcut.');
      const now = new Date().toISOString();
      const baseSlug = slugifyTurkish(input.name) || 'grup';
      let slug = baseSlug;
      let suffix = 2;
      while (groups.some((g) => g.slug === slug)) {
        slug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }
      const group: ProjectGroupDTO = {
        id: createId('grp'),
        name: input.name.trim(),
        slug,
        description: input.description ?? null,
        colorHex: (input.colorHex ?? '#F59E0B').toUpperCase(),
        sortOrder: input.sortOrder ?? groups.length,
        projectCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      snap.projectGroups = [...groups, group];
      commit(snap);
      return structuredClone(group);
    },

    async updateProjectGroup(
      id: string,
      patch: Partial<CreateProjectGroupInput>,
    ): Promise<ProjectGroupDTO> {
      const snap = read();
      const groups = snap.projectGroups ?? [];
      const group = groups.find((g) => g.id === id);
      if (!group) throw new Error('Proje grubu bulunamadı.');
      if (patch.name && patch.name.trim() !== group.name) {
        group.name = patch.name.trim();
        group.slug = slugifyTurkish(group.name) || group.slug;
      }
      if (patch.description !== undefined) group.description = patch.description ?? null;
      if (patch.colorHex !== undefined) group.colorHex = patch.colorHex.toUpperCase();
      if (patch.sortOrder !== undefined) group.sortOrder = patch.sortOrder;
      group.updatedAt = new Date().toISOString();
      for (const proj of snap.projects) {
        if (proj.groupId === group.id) {
          proj.group = {
            id: group.id,
            name: group.name,
            slug: group.slug,
            colorHex: group.colorHex,
          };
        }
      }
      snap.projectGroups = groups;
      commit(snap);
      return structuredClone({
        ...group,
        projectCount: snap.projects.filter((p) => p.groupId === group.id).length,
      });
    },

    async deleteProjectGroup(id: string): Promise<void> {
      const snap = read();
      snap.projectGroups = (snap.projectGroups ?? []).filter((g) => g.id !== id);
      for (const proj of snap.projects) {
        if (proj.groupId === id) {
          proj.groupId = null;
          proj.group = null;
        }
      }
      commit(snap);
    },

    async listProjects(): Promise<ProjectDTO[]> {
      return [...read().projects]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((p) => ({
          ...p,
          filaments: p.filaments.map((f) => ({ ...f })),
          bomItems: p.bomItems.map((b) => ({ ...b })),
        }));
    },

    async getProject(id: string): Promise<ProjectDTO> {
      const project = read().projects.find((p) => p.id === id);
      if (!project) throw new Error('Proje bulunamadı.');
      return structuredClone(project);
    },

    async getProjectByQr(qrToken: string): Promise<PartQrPayloadDTO> {
      const snap = read();
      const project = snap.projects.find((p) => p.qrToken === qrToken);
      if (!project) throw new Error('Bu QR koda ait parça bulunamadı.');
      const activeJobs = snap.jobs
        .filter(
          (j) =>
            j.projectId === project.id && (j.status === 'PRINTING' || j.status === 'QUEUED'),
        )
        .sort((a, b) => (a.status === 'PRINTING' ? -1 : b.status === 'PRINTING' ? 1 : 0));
      const partnerDistributions = snap.partnerStocks
        .filter((s) => s.projectId === project.id)
        .map((s) => {
          const partner = snap.partners.find((p) => p.id === s.partnerId);
          return { ...s, projectName: partner?.name ?? s.projectName };
        });
      const partnerStockQty = partnerDistributions.reduce((sum, s) => sum + s.quantity, 0);
      const activeDeliveries = snap.partnerDeliveries
        .filter(
          (d) =>
            (d.status === 'PREPARING' || d.status === 'IN_TRANSIT') &&
            d.items.some((item) => item.projectId === project.id),
        )
        .map((d) => ({
          ...d,
          partnerName: snap.partners.find((p) => p.id === d.partnerId)?.name ?? d.partnerName,
        }));
      const recentTransactions = snap.productStockTxs
        .filter((t) => t.projectId === project.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 10);

      return structuredClone({
        project,
        activeJobs,
        partnerStockQty,
        partnerDistributions,
        activeDeliveries,
        recentTransactions,
      });
    },

    async createProject(input: CreateProjectInput): Promise<ProjectDTO> {
      const snap = read();
      const now = new Date().toISOString();
      const linkedGroup = input.groupId
        ? ((snap.projectGroups ?? []).find((g) => g.id === input.groupId) ?? null)
        : null;
      const project: ProjectDTO = {
        id: createId('proj'),
        printerId: input.printerId ?? null,
        groupId: linkedGroup?.id ?? null,
        group: linkedGroup
          ? {
              id: linkedGroup.id,
              name: linkedGroup.name,
              slug: linkedGroup.slug,
              colorHex: linkedGroup.colorHex,
            }
          : null,
        qrToken: `LC-PART-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        sku: input.sku ?? null,
        warehouseStockQty: input.warehouseStockQty ?? 0,
        minStockQty: input.minStockQty ?? 3,
        name: input.name,
        description: input.description ?? null,
        tags: normalizeTags(input.tags ?? []),
        isCatalogVisible: input.isCatalogVisible ?? true,
        catalogPrice: input.catalogPrice ?? null,
        catalogDescription: input.catalogDescription ?? null,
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
      const nextPatch: Partial<ProjectDTO> = { ...patch };
      if (patch.tags !== undefined) {
        nextPatch.tags = normalizeTags(patch.tags);
      }
      if (patch.groupId !== undefined) {
        const linkedGroup = patch.groupId
          ? ((snap.projectGroups ?? []).find((g) => g.id === patch.groupId) ?? null)
          : null;
        nextPatch.groupId = linkedGroup?.id ?? null;
        nextPatch.group = linkedGroup
          ? {
              id: linkedGroup.id,
              name: linkedGroup.name,
              slug: linkedGroup.slug,
              colorHex: linkedGroup.colorHex,
            }
          : null;
      }
      Object.assign(project, nextPatch, { updatedAt: new Date().toISOString() });
      commit(snap);
      return structuredClone(project);
    },

    async deleteProject(id: string): Promise<void> {
      const snap = read();
      snap.projects = snap.projects.filter((p) => p.id !== id);
      commit(snap);
    },

    async listProjectStockTxs(projectId: string): Promise<ProductStockTransactionDTO[]> {
      const snap = read();
      return structuredClone(
        snap.productStockTxs
          .filter((t) => t.projectId === projectId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    },

    async adjustProjectStock(projectId: string, input: AdjustProductStockInput) {
      const snap = read();
      const project = snap.projects.find((p) => p.id === projectId);
      if (!project) throw new Error('Parça bulunamadı.');
      const nextQty = project.warehouseStockQty + input.deltaQty;
      if (nextQty < 0) {
        throw new Error(
          `Atölye mamul stoğu yetersiz (Mevcut: ${project.warehouseStockQty} adet).`,
        );
      }
      const now = new Date().toISOString();
      project.warehouseStockQty = nextQty;
      project.updatedAt = now;
      const transaction: ProductStockTransactionDTO = {
        id: createId('ptx'),
        projectId: project.id,
        printJobId: null,
        partnerId: null,
        type: input.type,
        deltaQty: input.deltaQty,
        balanceAfterQty: nextQty,
        unitPrice: input.unitPrice ?? null,
        note:
          input.note ??
          (input.type === 'DIRECT_SALE'
            ? 'Doğrudan perakende satış'
            : 'Manuel mamul stok ayarı'),
        createdAt: now,
      };
      snap.productStockTxs.unshift(transaction);
      commit(snap);
      return structuredClone({ project, transaction });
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

      let productStockAdded = 0;
      if (input.status === 'COMPLETED' && input.projectId) {
        const project = snap.projects.find((p) => p.id === input.projectId);
        if (project) {
          project.warehouseStockQty += input.quantity;
          project.updatedAt = now;
          productStockAdded = input.quantity;
          snap.productStockTxs.unshift({
            id: createId('ptx'),
            projectId: project.id,
            printJobId: jobId,
            partnerId: null,
            type: 'PRINT_COMPLETED',
            deltaQty: input.quantity,
            balanceAfterQty: project.warehouseStockQty,
            unitPrice: null,
            note: `Üretim tamamlandı: ${input.title}`,
            createdAt: now,
          });
        }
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
        productStockAdded,
        revertedAt: null,
        notes: input.notes ?? null,
        startedAt: input.status === 'PRINTING' || shouldDeduct ? now : null,
        completedAt: shouldDeduct ? now : null,
        createdAt: now,
        spoolUsages,
      };
      snap.jobs.unshift(job);
      commit(snap);
      return structuredClone(job);
    },

    async transitionJob(jobId: string, input: TransitionPrintJobInput): Promise<PrintJobDTO> {
      const snap = read();
      const job = snap.jobs.find((j) => j.id === jobId);
      if (!job) throw new Error('Baskı kaydı bulunamadı.');
      if (job.status === 'COMPLETED' || job.status === 'FAILED' || job.status === 'CANCELLED') {
        throw new Error('Bu baskı kaydı zaten sonlandı; durumu tekrar değiştirilemez.');
      }

      const now = new Date().toISOString();
      if (input.nextStatus === 'PRINTING') {
        job.status = 'PRINTING';
        job.startedAt = now;
        if (input.note) job.notes = input.note;
        commit(snap);
        return structuredClone(job);
      }

      if (input.nextStatus === 'CANCELLED') {
        job.status = 'CANCELLED';
        job.completedAt = now;
        if (input.note) job.notes = input.note;
        commit(snap);
        return structuredClone(job);
      }

      const isFailed = input.nextStatus === 'FAILED';
      if (
        isFailed &&
        (!input.failureCompletionPct ||
          input.failureCompletionPct < 1 ||
          input.failureCompletionPct > 100)
      ) {
        throw new Error('Başarısız baskı için %1–100 arasında tamamlanma oranı gereklidir.');
      }

      const factor = isFailed ? (input.failureCompletionPct ?? 100) / 100 : 1;
      let totalDeducted = 0;

      for (const usage of job.spoolUsages) {
        const desired = Math.round(usage.plannedGrams * factor);
        let actualDeducted = 0;
        if (usage.spoolId && desired > 0) {
          const spool = snap.spools.find((s) => s.id === usage.spoolId);
          if (spool) {
            const before = spool.remainingGrams;
            const after = Math.max(0, before - desired);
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
                printJobId: job.id,
                reversedTransactionId: null,
                type: 'PRINT_DEDUCTION',
                deltaGrams: -actualDeducted,
                balanceAfterGrams: after,
                note: isFailed
                  ? `Baskı (Hatalı %${input.failureCompletionPct}): ${job.title}`
                  : `Baskı Tamamlandı: ${job.title}`,
                createdAt: now,
              });
            }
          }
        }
        usage.deductedGrams = actualDeducted;
        totalDeducted += actualDeducted;
      }

      let productStockAdded = 0;
      if (!isFailed && job.projectId) {
        const project = snap.projects.find((p) => p.id === job.projectId);
        if (project) {
          project.warehouseStockQty += job.quantity;
          project.updatedAt = now;
          productStockAdded = job.quantity;
          snap.productStockTxs.unshift({
            id: createId('ptx'),
            projectId: project.id,
            printJobId: job.id,
            partnerId: null,
            type: 'PRINT_COMPLETED',
            deltaQty: job.quantity,
            balanceAfterQty: project.warehouseStockQty,
            unitPrice: null,
            note: `Üretim tamamlandı: ${job.title}`,
            createdAt: now,
          });
        }
      }

      job.status = input.nextStatus;
      job.failureCompletionPct = isFailed ? (input.failureCompletionPct ?? 100) : null;
      job.totalDeductedGrams = totalDeducted;
      job.realizedCogs = Number((job.realizedCogs * factor).toFixed(2));
      job.stockDeducted = totalDeducted > 0;
      job.productStockAdded = productStockAdded;
      job.completedAt = now;
      if (input.note) job.notes = input.note;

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

      if (job.projectId && job.productStockAdded > 0) {
        const project = snap.projects.find((p) => p.id === job.projectId);
        if (project) {
          const after = Math.max(0, project.warehouseStockQty - job.productStockAdded);
          const actualDelta = after - project.warehouseStockQty;
          project.warehouseStockQty = after;
          project.updatedAt = now;
          if (actualDelta !== 0) {
            snap.productStockTxs.unshift({
              id: createId('ptx'),
              projectId: project.id,
              printJobId: job.id,
              partnerId: null,
              type: 'PRINT_REVERT',
              deltaQty: actualDelta,
              balanceAfterQty: after,
              unitPrice: null,
              note: `Baskı geri alındı: ${job.title}`,
              createdAt: now,
            });
          }
        }
      }

      job.revertedAt = now;
      commit(snap);
      return structuredClone(job);
    },

    async listPartners(): Promise<SalesPartnerDTO[]> {
      const snap = read();
      return snap.partners.map((partner) => {
        const deliveries = snap.partnerDeliveries.filter((d) => d.partnerId === partner.id);
        const sales = snap.partnerSales.filter((s) => s.partnerId === partner.id);
        const payments = snap.partnerPayments.filter((p) => p.partnerId === partner.id);
        const stocks = snap.partnerStocks.filter((st) => st.partnerId === partner.id);
        return structuredClone({
          ...partner,
          summary: computePartnerSummary(deliveries, sales, payments, stocks),
        });
      });
    },

    async getPartnerDetail(id: string): Promise<PartnerDetailDTO> {
      const snap = read();
      const base = snap.partners.find((p) => p.id === id);
      if (!base) throw new Error('Satış noktası bulunamadı.');
      const deliveries = snap.partnerDeliveries
        .filter((d) => d.partnerId === id)
        .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate));
      const sales = snap.partnerSales
        .filter((s) => s.partnerId === id)
        .sort((a, b) => b.soldAt.localeCompare(a.soldAt));
      const payments = snap.partnerPayments
        .filter((p) => p.partnerId === id)
        .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
      const stocks = snap.partnerStocks.filter((st) => st.partnerId === id);

      return structuredClone({
        partner: {
          ...base,
          summary: computePartnerSummary(deliveries, sales, payments, stocks),
        },
        stocks,
        deliveries,
        sales,
        payments,
      });
    },

    async createPartner(input: CreatePartnerInput): Promise<SalesPartnerDTO> {
      const snap = read();
      const now = new Date().toISOString();
      const base = {
        id: createId('partner'),
        name: input.name,
        type: input.type,
        contactName: input.contactName ?? null,
        phone: input.phone ?? null,
        location: input.location ?? null,
        defaultCommissionPct: input.defaultCommissionPct,
        notes: input.notes ?? null,
        isActive: true,
        createdAt: now,
      };
      snap.partners.unshift(base);
      commit(snap);
      return structuredClone({
        ...base,
        summary: computePartnerSummary([], [], [], []),
      });
    },

    async updatePartner(id: string, patch): Promise<SalesPartnerDTO> {
      const snap = read();
      const target = snap.partners.find((p) => p.id === id);
      if (!target) throw new Error('Satış noktası bulunamadı.');
      Object.assign(target, patch);
      commit(snap);
      const detail = await this.getPartnerDetail(id);
      return detail.partner;
    },

    async deletePartner(id: string): Promise<void> {
      const snap = read();
      snap.partners = snap.partners.filter((p) => p.id !== id);
      snap.partnerStocks = snap.partnerStocks.filter((s) => s.partnerId !== id);
      commit(snap);
    },

    async deliverToPartner(
      partnerId: string,
      input: CreatePartnerDeliveryInput,
    ): Promise<PartnerDetailDTO> {
      const snap = read();
      const partner = snap.partners.find((p) => p.id === partnerId);
      if (!partner) throw new Error('Satış noktası bulunamadı.');
      if (input.items.length === 0) throw new Error('En az 1 parça seçmelisiniz.');

      const now = new Date().toISOString();
      const status = input.status ?? 'DELIVERED';
      const billingMode = input.billingMode ?? partner.type;
      const isWholesale = billingMode === 'WHOLESALE';

      // Önce tüm stok yeterliliğini atomik olarak doğrula
      for (const item of input.items) {
        const proj = snap.projects.find((p) => p.id === item.projectId);
        if (!proj) throw new Error('Teslim edilmek istenen parça bulunamadı.');
        if (proj.warehouseStockQty < item.quantity) {
          throw new Error(
            `"${proj.name}" için atölye mamul stoğu yetersiz (Mevcut: ${proj.warehouseStockQty} adet, İstenen: ${item.quantity} adet).`,
          );
        }
      }

      let totalAgreedAmount = 0;
      const deliveryItems = [];

      for (const item of input.items) {
        const proj = snap.projects.find((p) => p.id === item.projectId)!;
        proj.warehouseStockQty -= item.quantity;
        proj.updatedAt = now;
        snap.productStockTxs.unshift({
          id: createId('ptx'),
          projectId: proj.id,
          printJobId: null,
          partnerId,
          type: 'PARTNER_DELIVERY',
          deltaQty: -item.quantity,
          balanceAfterQty: proj.warehouseStockQty,
          unitPrice: item.agreedUnitPrice,
          note:
            status === 'DELIVERED'
              ? `Teslimat: ${partner.name} (${item.quantity} adet)`
              : `Sevkiyat rezervasyonu (${status === 'PREPARING' ? 'Hazırlanıyor' : 'Yolda'}): ${partner.name}`,
          createdAt: now,
        });

        if (status === 'DELIVERED') {
          const existingStock = snap.partnerStocks.find(
            (s) => s.partnerId === partnerId && s.projectId === proj.id,
          );
          if (existingStock) {
            existingStock.quantity += isWholesale ? 0 : item.quantity;
            existingStock.deliveredTotalQty += item.quantity;
            existingStock.soldTotalQty += isWholesale ? item.quantity : 0;
            existingStock.lastAgreedUnitPrice = item.agreedUnitPrice;
            existingStock.lastUnitCogs = proj.calculatedCogs;
            existingStock.updatedAt = now;
          } else {
            snap.partnerStocks.push({
              id: createId('ps'),
              partnerId,
              projectId: proj.id,
              projectName: proj.name,
              quantity: isWholesale ? 0 : item.quantity,
              deliveredTotalQty: item.quantity,
              soldTotalQty: isWholesale ? item.quantity : 0,
              returnedTotalQty: 0,
              lastAgreedUnitPrice: item.agreedUnitPrice,
              lastUnitCogs: proj.calculatedCogs,
              updatedAt: now,
            });
          }
        }

        totalAgreedAmount += item.quantity * item.agreedUnitPrice;
        deliveryItems.push({
          id: createId('deli'),
          projectId: proj.id,
          projectNameSnapshot: proj.name,
          quantity: item.quantity,
          shelfPrice: item.shelfPrice ?? null,
          commissionPct: item.commissionPct,
          agreedUnitPrice: item.agreedUnitPrice,
          unitCogsSnapshot: proj.calculatedCogs,
        });
      }

      snap.partnerDeliveries.unshift({
        id: createId('del'),
        partnerId,
        partnerName: partner.name,
        status,
        deliveryDate: input.deliveryDate ?? now,
        dispatchedAt: status === 'IN_TRANSIT' || status === 'DELIVERED' ? now : null,
        deliveredAt: status === 'DELIVERED' ? now : null,
        trackingCode: input.trackingCode ?? null,
        recipientName: input.recipientName ?? null,
        billingMode,
        totalAgreedAmount: Number(totalAgreedAmount.toFixed(2)),
        notes: input.notes ?? null,
        createdAt: now,
        items: deliveryItems,
      });

      commit(snap);
      return this.getPartnerDetail(partnerId);
    },

    async listDeliveries(): Promise<PartnerDeliveryDTO[]> {
      const snap = read();
      return structuredClone(
        [...snap.partnerDeliveries]
          .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate))
          .map((d) => ({
            ...d,
            partnerName: snap.partners.find((p) => p.id === d.partnerId)?.name ?? d.partnerName,
          })),
      );
    },

    async transitionDelivery(
      deliveryId: string,
      input: TransitionDeliveryInput,
    ): Promise<PartnerDeliveryDTO> {
      const snap = read();
      const delivery = snap.partnerDeliveries.find((d) => d.id === deliveryId);
      if (!delivery) throw new Error('Teslimat kaydı bulunamadı.');
      if (delivery.status === 'DELIVERED' || delivery.status === 'CANCELLED') {
        throw new Error('Bu teslimat zaten sonlandı; durumu tekrar değiştirilemez.');
      }

      const now = new Date().toISOString();
      if (input.nextStatus === 'IN_TRANSIT') {
        delivery.status = 'IN_TRANSIT';
        delivery.dispatchedAt = now;
        if (input.trackingCode !== undefined) delivery.trackingCode = input.trackingCode;
        if (input.note) delivery.notes = input.note;
        commit(snap);
        return structuredClone(delivery);
      }

      if (input.nextStatus === 'CANCELLED') {
        for (const item of delivery.items) {
          if (!item.projectId) continue;
          const proj = snap.projects.find((p) => p.id === item.projectId);
          if (!proj) continue;
          proj.warehouseStockQty += item.quantity;
          proj.updatedAt = now;
          snap.productStockTxs.unshift({
            id: createId('ptx'),
            projectId: proj.id,
            printJobId: null,
            partnerId: delivery.partnerId,
            type: 'PARTNER_RETURN',
            deltaQty: item.quantity,
            balanceAfterQty: proj.warehouseStockQty,
            unitPrice: null,
            note: input.note ?? 'İptal edilen sevkiyat atölye stoğuna geri eklendi',
            createdAt: now,
          });
        }
        delivery.status = 'CANCELLED';
        if (input.note) delivery.notes = input.note;
        commit(snap);
        return structuredClone(delivery);
      }

      // DELIVERED
      const isWholesale = delivery.billingMode === 'WHOLESALE';
      for (const item of delivery.items) {
        if (!item.projectId) continue;
        const existingStock = snap.partnerStocks.find(
          (s) => s.partnerId === delivery.partnerId && s.projectId === item.projectId,
        );
        if (existingStock) {
          existingStock.quantity += isWholesale ? 0 : item.quantity;
          existingStock.deliveredTotalQty += item.quantity;
          existingStock.soldTotalQty += isWholesale ? item.quantity : 0;
          existingStock.lastAgreedUnitPrice = item.agreedUnitPrice;
          existingStock.lastUnitCogs = item.unitCogsSnapshot;
          existingStock.updatedAt = now;
        } else {
          snap.partnerStocks.push({
            id: createId('ps'),
            partnerId: delivery.partnerId,
            projectId: item.projectId,
            projectName: item.projectNameSnapshot,
            quantity: isWholesale ? 0 : item.quantity,
            deliveredTotalQty: item.quantity,
            soldTotalQty: isWholesale ? item.quantity : 0,
            returnedTotalQty: 0,
            lastAgreedUnitPrice: item.agreedUnitPrice,
            lastUnitCogs: item.unitCogsSnapshot,
            updatedAt: now,
          });
        }
      }
      delivery.status = 'DELIVERED';
      delivery.deliveredAt = now;
      if (input.recipientName !== undefined) delivery.recipientName = input.recipientName;
      if (input.trackingCode !== undefined) delivery.trackingCode = input.trackingCode;
      if (input.note) delivery.notes = input.note;

      commit(snap);
      return structuredClone(delivery);
    },

    async recordPartnerSale(
      partnerId: string,
      input: RecordPartnerSaleInput,
    ): Promise<PartnerDetailDTO> {
      const snap = read();
      const partner = snap.partners.find((p) => p.id === partnerId);
      if (!partner) throw new Error('Satış noktası bulunamadı.');
      const stock = snap.partnerStocks.find(
        (s) => s.partnerId === partnerId && s.projectId === input.projectId,
      );
      if (!stock || stock.quantity < input.quantity) {
        throw new Error(
          `Bayide bu parça için yeterli stok yok (Mevcut: ${stock?.quantity ?? 0} adet).`,
        );
      }

      const now = new Date().toISOString();
      stock.quantity -= input.quantity;
      stock.soldTotalQty += input.quantity;
      stock.lastAgreedUnitPrice = input.agreedUnitPrice;
      stock.updatedAt = now;

      const totalReceivable = Number((input.quantity * input.agreedUnitPrice).toFixed(2));
      const estimatedProfit = Number(
        (input.quantity * (input.agreedUnitPrice - stock.lastUnitCogs)).toFixed(2),
      );

      snap.partnerSales.unshift({
        id: createId('psale'),
        partnerId,
        projectId: input.projectId,
        projectNameSnapshot: stock.projectName,
        quantity: input.quantity,
        agreedUnitPrice: input.agreedUnitPrice,
        unitCogsSnapshot: stock.lastUnitCogs,
        totalReceivable,
        estimatedProfit,
        soldAt: input.soldAt ?? now,
        note: input.note ?? null,
        createdAt: now,
      });

      commit(snap);
      return this.getPartnerDetail(partnerId);
    },

    async returnFromPartner(
      partnerId: string,
      input: ReturnPartnerStockInput,
    ): Promise<PartnerDetailDTO> {
      const snap = read();
      const partner = snap.partners.find((p) => p.id === partnerId);
      if (!partner) throw new Error('Satış noktası bulunamadı.');
      const stock = snap.partnerStocks.find(
        (s) => s.partnerId === partnerId && s.projectId === input.projectId,
      );
      if (!stock || stock.quantity < input.quantity) {
        throw new Error(
          `Bayide iade alınabilecek yeterli stok yok (Mevcut: ${stock?.quantity ?? 0} adet).`,
        );
      }
      const proj = snap.projects.find((p) => p.id === input.projectId);
      if (!proj) throw new Error('Parça bulunamadı.');

      const now = new Date().toISOString();
      stock.quantity -= input.quantity;
      stock.returnedTotalQty += input.quantity;
      stock.updatedAt = now;

      proj.warehouseStockQty += input.quantity;
      proj.updatedAt = now;
      snap.productStockTxs.unshift({
        id: createId('ptx'),
        projectId: proj.id,
        printJobId: null,
        partnerId,
        type: 'PARTNER_RETURN',
        deltaQty: input.quantity,
        balanceAfterQty: proj.warehouseStockQty,
        unitPrice: null,
        note: input.note ?? `Bayiden iade: ${partner.name}`,
        createdAt: now,
      });

      commit(snap);
      return this.getPartnerDetail(partnerId);
    },

    async recordPartnerPayment(
      partnerId: string,
      input: RecordPartnerPaymentInput,
    ): Promise<PartnerDetailDTO> {
      const snap = read();
      const partner = snap.partners.find((p) => p.id === partnerId);
      if (!partner) throw new Error('Satış noktası bulunamadı.');
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        throw new Error('Ödeme tutarı 0’dan büyük olmalıdır.');
      }
      const now = new Date().toISOString();
      snap.partnerPayments.unshift({
        id: createId('ppay'),
        partnerId,
        amount: Number(input.amount.toFixed(2)),
        method: input.method,
        paidAt: input.paidAt ?? now,
        note: input.note ?? null,
        createdAt: now,
      });
      commit(snap);
      return this.getPartnerDetail(partnerId);
    },

    async getDashboardData(): Promise<DashboardDatasetDTO> {
      const snap = read();
      const partners = await this.listPartners();
      const partnerMap = new Map(snap.partners.map((p) => [p.id, p.name]));
      const deliveries = snap.partnerDeliveries
        .map((d) => ({
          ...d,
          partnerName: d.partnerName ?? partnerMap.get(d.partnerId),
          items: d.items.map((item) => ({ ...item })),
        }))
        .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate));

      return {
        settings: { ...snap.settings },
        spools: snap.spools.map((s) => ({ ...s })),
        printers: snap.printers.map((p) => ({
          ...p,
          amsUnits: p.amsUnits.map((u) => ({
            ...u,
            slots: u.slots.map((sl) => ({ ...sl })),
          })),
        })),
        jobs: [...snap.jobs]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((j) => ({ ...j, spoolUsages: j.spoolUsages.map((u) => ({ ...u })) })),
        projects: [...snap.projects]
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .map((p) => ({
            ...p,
            filaments: p.filaments.map((f) => ({ ...f })),
            bomItems: p.bomItems.map((b) => ({ ...b })),
          })),
        partners,
        deliveries,
        supplies: snap.supplies.map((s) => ({ ...s })),
      };
    },

    async getFinanceData(): Promise<FinanceDatasetDTO> {
      const snap = read();
      const partners = await this.listPartners();
      const partnerMap = new Map(snap.partners.map((p) => [p.id, p.name]));
      const deliveries = snap.partnerDeliveries.map((d) => ({
        ...d,
        partnerName: d.partnerName ?? partnerMap.get(d.partnerId),
        items: d.items.map((item) => ({ ...item })),
      }));
      return {
        settings: { ...snap.settings },
        jobs: snap.jobs.map((j) => ({
          ...j,
          spoolUsages: j.spoolUsages.map((u) => ({ ...u })),
        })),
        projects: snap.projects.map((p) => ({
          ...p,
          filaments: p.filaments.map((f) => ({ ...f })),
          bomItems: p.bomItems.map((b) => ({ ...b })),
        })),
        partners,
        deliveries,
        partnerSales: snap.partnerSales.map((s) => ({ ...s })),
        partnerPayments: snap.partnerPayments.map((p) => ({ ...p })),
        spools: snap.spools.map((s) => ({ ...s })),
      };
    },
  };
}
