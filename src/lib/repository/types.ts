import type { CurrencyCode } from '@/lib/format';
import type { FilamentMaterial } from '@/lib/slicer/types';

export type SpoolStatus = 'ACTIVE' | 'LOW' | 'EMPTY' | 'ARCHIVED';
export type SpoolTxType =
  | 'INITIAL'
  | 'PRINT_DEDUCTION'
  | 'QR_QUICK_DEDUCT'
  | 'MANUAL_ADJUSTMENT'
  | 'WEIGH_IN_SYNC'
  | 'REVERSAL';
export type AmsUnitType = 'AMS' | 'EXTERNAL';
export type SupplyCategory = 'HARDWARE' | 'PACKAGING' | 'CONSUMABLE' | 'SHIPPING';
export type SlicerFileType = 'THREE_MF' | 'GCODE' | 'MANUAL';
export type PrintJobStatus = 'QUEUED' | 'PRINTING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface UserSettingsDTO {
  currency: CurrencyCode;
  electricityRatePerKwh: number;
  hourlyLaborRate: number;
  defaultFailureRatePct: number;
  defaultProfitMarginPct: number;
  defaultMarketplaceFeePct: number;
  defaultVatPct: number;
  marketplaceFeeOnGross: boolean;
  lowStockThresholdGrams: number;
}

export interface AmsSlotDTO {
  id: string;
  amsUnitId: string;
  slotIndex: number;
  spoolId: string | null;
}

export interface AmsUnitDTO {
  id: string;
  printerId: string;
  type: AmsUnitType;
  unitIndex: number;
  name: string;
  slotCount: number;
  slots: AmsSlotDTO[];
}

export interface PrinterDTO {
  id: string;
  name: string;
  brand: string;
  modelId: string | null;
  nozzleDiameterMm: number;
  powerWatts: number;
  purchasePrice: number;
  lifespanHours: number;
  maintenancePerHour: number;
  isDefault: boolean;
  amsUnits: AmsUnitDTO[];
}

export interface SpoolDTO {
  id: string;
  qrToken: string;
  brand: string;
  name: string;
  material: FilamentMaterial;
  subtype: string | null;
  colorHex: string;
  colorName: string | null;
  diameterMm: number;
  initialWeightGrams: number;
  remainingGrams: number;
  tareWeightGrams: number | null;
  purchasePrice: number;
  lowStockThresholdGrams: number | null;
  status: SpoolStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpoolTransactionDTO {
  id: string;
  spoolId: string;
  printJobId: string | null;
  reversedTransactionId: string | null;
  type: SpoolTxType;
  deltaGrams: number;
  balanceAfterGrams: number;
  note: string | null;
  createdAt: string;
}

export interface SupplyItemDTO {
  id: string;
  name: string;
  category: SupplyCategory;
  unitCost: number;
  unitLabel: string;
  supplierUrl: string | null;
}

export interface ProjectFilamentDTO {
  id?: string;
  spoolId: string | null;
  slotIndex: number;
  material: FilamentMaterial;
  colorHex: string;
  modelGrams: number;
  flushGrams: number;
  fallbackPricePerKg: number;
}

export interface ProjectBomItemDTO {
  id?: string;
  supplyItemId: string | null;
  name: string;
  category: SupplyCategory;
  quantity: number;
  unitCost: number;
}

export interface ProjectDTO {
  id: string;
  printerId: string | null;
  name: string;
  description: string | null;
  sourceFileName: string | null;
  sourceFileType: SlicerFileType;
  selectedPlateIndex: number;
  plateCount: number;
  plateName: string | null;
  slicerPrinterModelId: string | null;
  nozzleDiameterMm: number | null;
  thumbnailDataUrl: string | null;
  printTimeSeconds: number;
  totalWeightGrams: number;
  flushWeightGrams: number;
  failureRatePct: number;
  laborMinutes: number;
  hourlyLaborRate: number;
  electricityRatePerKwh: number;
  targetProfitMarginPct: number;
  marketplaceFeePct: number;
  vatPct: number;
  marketplaceFeeOnGross: boolean;
  calculatedCogs: number;
  suggestedRetailPrice: number;
  estimatedNetProfit: number;
  filaments: ProjectFilamentDTO[];
  bomItems: ProjectBomItemDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface PrintJobSpoolUsageDTO {
  id: string;
  spoolId: string | null;
  spoolNameSnapshot: string;
  plannedGrams: number;
  deductedGrams: number;
  unitCostPerGram: number;
}

export interface PrintJobDTO {
  id: string;
  projectId: string | null;
  printerId: string | null;
  title: string;
  status: PrintJobStatus;
  quantity: number;
  failureCompletionPct: number | null;
  actualPrintTimeSeconds: number;
  totalDeductedGrams: number;
  realizedCogs: number;
  salePrice: number | null;
  stockDeducted: boolean;
  revertedAt: string | null;
  notes: string | null;
  createdAt: string;
  spoolUsages: PrintJobSpoolUsageDTO[];
}

export type AdjustSpoolInput =
  | {
      mode: 'DELTA';
      deltaGrams: number;
      type?: 'QR_QUICK_DEDUCT' | 'MANUAL_ADJUSTMENT';
      note?: string;
    }
  | {
      mode: 'WEIGH_IN';
      grossScaleGrams: number;
      tareWeightGrams?: number;
      note?: string;
    }
  | {
      mode: 'MARK_EMPTY';
      note?: string;
    };

export type QrQuickActionInput =
  | { action: 'DEDUCT'; grams: number; note?: string }
  | { action: 'WEIGH_IN'; grossScaleGrams: number; tareWeightGrams?: number; note?: string }
  | { action: 'MARK_EMPTY'; note?: string }
  | { action: 'ASSIGN_AMS'; slotId: string };

export interface CreatePrinterInput {
  name: string;
  brand: string;
  modelId?: string | null;
  nozzleDiameterMm: number;
  powerWatts: number;
  purchasePrice: number;
  lifespanHours: number;
  maintenancePerHour: number;
  amsUnitCount: number;
  isDefault?: boolean;
}

export interface CreateSpoolInput {
  brand: string;
  name: string;
  material: FilamentMaterial;
  subtype?: string | null;
  colorHex: string;
  colorName?: string | null;
  diameterMm?: number;
  initialWeightGrams: number;
  remainingGrams: number;
  tareWeightGrams?: number | null;
  purchasePrice: number;
  lowStockThresholdGrams?: number | null;
  notes?: string | null;
}

export interface CreateSupplyInput {
  name: string;
  category: SupplyCategory;
  unitCost: number;
  unitLabel: string;
  supplierUrl?: string | null;
}

export interface CreateProjectInput {
  printerId?: string | null;
  name: string;
  description?: string | null;
  sourceFileName?: string | null;
  sourceFileType: SlicerFileType;
  selectedPlateIndex: number;
  plateCount: number;
  plateName?: string | null;
  slicerPrinterModelId?: string | null;
  nozzleDiameterMm?: number | null;
  thumbnailDataUrl?: string | null;
  printTimeSeconds: number;
  totalWeightGrams: number;
  flushWeightGrams: number;
  failureRatePct: number;
  laborMinutes: number;
  hourlyLaborRate: number;
  electricityRatePerKwh: number;
  targetProfitMarginPct: number;
  marketplaceFeePct: number;
  vatPct: number;
  marketplaceFeeOnGross: boolean;
  calculatedCogs: number;
  suggestedRetailPrice: number;
  estimatedNetProfit: number;
  filaments: ProjectFilamentDTO[];
  bomItems: ProjectBomItemDTO[];
}

export interface CreatePrintJobInput {
  projectId?: string | null;
  printerId?: string | null;
  title: string;
  status: PrintJobStatus;
  quantity: number;
  failureCompletionPct?: number | null;
  actualPrintTimeSeconds: number;
  realizedCogs: number;
  salePrice?: number | null;
  notes?: string | null;
  filaments: Array<{
    spoolId?: string | null;
    spoolNameSnapshot: string;
    plannedGrams: number;
    unitCostPerGram: number;
  }>;
}

export interface WorkspaceSnapshot {
  settings: UserSettingsDTO;
  printers: PrinterDTO[];
  spools: SpoolDTO[];
  transactions: SpoolTransactionDTO[];
  supplies: SupplyItemDTO[];
  projects: ProjectDTO[];
  jobs: PrintJobDTO[];
}

export interface WorkspaceRepository {
  getSettings(): Promise<UserSettingsDTO>;
  updateSettings(patch: Partial<UserSettingsDTO>): Promise<UserSettingsDTO>;

  listPrinters(): Promise<PrinterDTO[]>;
  createPrinter(input: CreatePrinterInput): Promise<PrinterDTO>;
  updatePrinter(id: string, patch: Partial<CreatePrinterInput>): Promise<PrinterDTO>;
  deletePrinter(id: string): Promise<void>;
  assignAmsSlot(slotId: string, spoolId: string | null): Promise<PrinterDTO[]>;

  listSpools(): Promise<SpoolDTO[]>;
  getSpoolDetail(id: string): Promise<{ spool: SpoolDTO; transactions: SpoolTransactionDTO[] }>;
  getSpoolByQr(qrToken: string): Promise<SpoolDTO>;
  createSpool(input: CreateSpoolInput): Promise<SpoolDTO>;
  updateSpool(id: string, patch: Partial<SpoolDTO>): Promise<SpoolDTO>;
  deleteSpool(id: string): Promise<void>;
  adjustSpool(
    id: string,
    input: AdjustSpoolInput,
  ): Promise<{
    spool: SpoolDTO;
    transaction: SpoolTransactionDTO;
  }>;
  qrQuickAction(
    qrToken: string,
    input: QrQuickActionInput,
  ): Promise<{
    spool: SpoolDTO;
    printers?: PrinterDTO[];
  }>;

  listSupplies(): Promise<SupplyItemDTO[]>;
  createSupply(input: CreateSupplyInput): Promise<SupplyItemDTO>;
  updateSupply(id: string, patch: Partial<CreateSupplyInput>): Promise<SupplyItemDTO>;
  deleteSupply(id: string): Promise<void>;

  listProjects(): Promise<ProjectDTO[]>;
  getProject(id: string): Promise<ProjectDTO>;
  createProject(input: CreateProjectInput): Promise<ProjectDTO>;
  updateProject(id: string, patch: Partial<CreateProjectInput>): Promise<ProjectDTO>;
  deleteProject(id: string): Promise<void>;

  listJobs(): Promise<PrintJobDTO[]>;
  createJob(input: CreatePrintJobInput): Promise<PrintJobDTO>;
  revertJob(jobId: string): Promise<PrintJobDTO>;
}
