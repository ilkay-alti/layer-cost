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
export type ProductStockTxType =
  | 'PRINT_COMPLETED'
  | 'PRINT_REVERT'
  | 'MANUAL_ADJUSTMENT'
  | 'DIRECT_SALE'
  | 'PARTNER_DELIVERY'
  | 'PARTNER_RETURN';
export type PartnerType = 'CONSIGNMENT' | 'WHOLESALE' | 'ONLINE';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'POS_CARD' | 'OTHER';
export type DeliveryStatus = 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';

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
  catalogEnabled: boolean;
  catalogSlug: string | null;
  catalogTitle: string | null;
  catalogSubtitle: string | null;
  catalogWhatsapp: string | null;
  catalogShowPrices: boolean;
  catalogShowStockBadge: boolean;
}

export interface ProjectGroupSummaryDTO {
  id: string;
  name: string;
  slug: string;
  colorHex: string;
}

export interface ProjectGroupDTO extends ProjectGroupSummaryDTO {
  description: string | null;
  sortOrder: number;
  projectCount?: number;
  createdAt: string;
  updatedAt: string;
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
  groupId: string | null;
  group: ProjectGroupSummaryDTO | null;
  qrToken: string;
  sku: string | null;
  warehouseStockQty: number;
  minStockQty: number;
  name: string;
  description: string | null;
  tags: string[];
  isCatalogVisible: boolean;
  catalogPrice: number | null;
  catalogDescription: string | null;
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
  productStockAdded: number;
  revertedAt: string | null;
  notes: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  spoolUsages: PrintJobSpoolUsageDTO[];
}

export interface ProductStockTransactionDTO {
  id: string;
  projectId: string;
  printJobId: string | null;
  partnerId: string | null;
  type: ProductStockTxType;
  deltaQty: number;
  balanceAfterQty: number;
  unitPrice: number | null;
  note: string | null;
  createdAt: string;
}

export interface PartnerSummaryDTO {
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

export interface SalesPartnerDTO {
  id: string;
  name: string;
  type: PartnerType;
  contactName: string | null;
  phone: string | null;
  location: string | null;
  defaultCommissionPct: number;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  summary: PartnerSummaryDTO;
}

export interface PartnerProductStockDTO {
  id: string;
  partnerId: string;
  projectId: string;
  projectName: string;
  quantity: number;
  deliveredTotalQty: number;
  soldTotalQty: number;
  returnedTotalQty: number;
  lastAgreedUnitPrice: number;
  lastUnitCogs: number;
  updatedAt: string;
}

export interface PartnerDeliveryItemDTO {
  id: string;
  projectId: string | null;
  projectNameSnapshot: string;
  quantity: number;
  shelfPrice: number | null;
  commissionPct: number;
  agreedUnitPrice: number;
  unitCogsSnapshot: number;
}

export interface PartnerDeliveryDTO {
  id: string;
  partnerId: string;
  partnerName?: string;
  status: DeliveryStatus;
  deliveryDate: string;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  trackingCode: string | null;
  recipientName: string | null;
  billingMode: PartnerType;
  totalAgreedAmount: number;
  notes: string | null;
  createdAt: string;
  items: PartnerDeliveryItemDTO[];
}

export interface PartnerSaleDTO {
  id: string;
  partnerId: string;
  projectId: string | null;
  projectNameSnapshot: string;
  quantity: number;
  agreedUnitPrice: number;
  unitCogsSnapshot: number;
  totalReceivable: number;
  estimatedProfit: number;
  soldAt: string;
  note: string | null;
  createdAt: string;
}

export interface PartnerPaymentDTO {
  id: string;
  partnerId: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  note: string | null;
  createdAt: string;
}

export interface PartnerDetailDTO {
  partner: SalesPartnerDTO;
  stocks: PartnerProductStockDTO[];
  deliveries: PartnerDeliveryDTO[];
  sales: PartnerSaleDTO[];
  payments: PartnerPaymentDTO[];
}

export interface PartQrPayloadDTO {
  project: ProjectDTO;
  activeJobs: PrintJobDTO[];
  partnerStockQty: number;
  partnerDistributions: PartnerProductStockDTO[];
  activeDeliveries: PartnerDeliveryDTO[];
  recentTransactions: ProductStockTransactionDTO[];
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

export interface CreateProjectGroupInput {
  name: string;
  description?: string | null;
  colorHex?: string;
  sortOrder?: number;
}

export interface CreateProjectInput {
  printerId?: string | null;
  groupId?: string | null;
  sku?: string | null;
  warehouseStockQty?: number;
  minStockQty?: number;
  name: string;
  description?: string | null;
  tags?: string[];
  isCatalogVisible?: boolean;
  catalogPrice?: number | null;
  catalogDescription?: string | null;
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

export interface TransitionPrintJobInput {
  nextStatus: 'PRINTING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  failureCompletionPct?: number | null;
  note?: string;
}

export interface AdjustProductStockInput {
  type: 'MANUAL_ADJUSTMENT' | 'DIRECT_SALE';
  deltaQty: number;
  unitPrice?: number | null;
  note?: string;
}

export interface CreatePartnerInput {
  name: string;
  type: PartnerType;
  contactName?: string | null;
  phone?: string | null;
  location?: string | null;
  defaultCommissionPct: number;
  notes?: string | null;
}

export interface CreatePartnerDeliveryInput {
  deliveryDate?: string;
  status?: 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED';
  trackingCode?: string | null;
  recipientName?: string | null;
  billingMode?: PartnerType;
  items: Array<{
    projectId: string;
    quantity: number;
    shelfPrice?: number | null;
    commissionPct: number;
    agreedUnitPrice: number;
  }>;
  notes?: string | null;
}

export interface TransitionDeliveryInput {
  nextStatus: 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
  trackingCode?: string | null;
  recipientName?: string | null;
  note?: string;
}

export interface RecordPartnerSaleInput {
  projectId: string;
  quantity: number;
  agreedUnitPrice: number;
  soldAt?: string;
  note?: string | null;
}

export interface ReturnPartnerStockInput {
  projectId: string;
  quantity: number;
  note?: string | null;
}

export interface RecordPartnerPaymentInput {
  amount: number;
  method: PaymentMethod;
  paidAt?: string;
  note?: string | null;
}

export interface DashboardDatasetDTO {
  settings: UserSettingsDTO;
  spools: SpoolDTO[];
  printers: PrinterDTO[];
  jobs: PrintJobDTO[];
  projects: ProjectDTO[];
  partners: SalesPartnerDTO[];
  deliveries: PartnerDeliveryDTO[];
  supplies: SupplyItemDTO[];
}

export interface FinanceDatasetDTO {
  settings: UserSettingsDTO;
  jobs: PrintJobDTO[];
  projects: ProjectDTO[];
  partners: SalesPartnerDTO[];
  deliveries: PartnerDeliveryDTO[];
  partnerSales: PartnerSaleDTO[];
  partnerPayments: PartnerPaymentDTO[];
  spools: SpoolDTO[];
}

export interface WorkspaceSnapshot {
  settings: UserSettingsDTO;
  printers: PrinterDTO[];
  spools: SpoolDTO[];
  transactions: SpoolTransactionDTO[];
  supplies: SupplyItemDTO[];
  projectGroups?: ProjectGroupDTO[];
  projects: ProjectDTO[];
  jobs: PrintJobDTO[];
  productStockTxs: ProductStockTransactionDTO[];
  partners: Array<Omit<SalesPartnerDTO, 'summary'>>;
  partnerStocks: PartnerProductStockDTO[];
  partnerDeliveries: PartnerDeliveryDTO[];
  partnerSales: PartnerSaleDTO[];
  partnerPayments: PartnerPaymentDTO[];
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

  listProjectGroups(): Promise<ProjectGroupDTO[]>;
  createProjectGroup(input: CreateProjectGroupInput): Promise<ProjectGroupDTO>;
  updateProjectGroup(
    id: string,
    patch: Partial<CreateProjectGroupInput>,
  ): Promise<ProjectGroupDTO>;
  deleteProjectGroup(id: string): Promise<void>;

  listProjects(): Promise<ProjectDTO[]>;
  getProject(id: string): Promise<ProjectDTO>;
  getProjectByQr(qrToken: string): Promise<PartQrPayloadDTO>;
  createProject(input: CreateProjectInput): Promise<ProjectDTO>;
  updateProject(id: string, patch: Partial<CreateProjectInput>): Promise<ProjectDTO>;
  deleteProject(id: string): Promise<void>;
  listProjectStockTxs(projectId: string): Promise<ProductStockTransactionDTO[]>;
  adjustProjectStock(
    projectId: string,
    input: AdjustProductStockInput,
  ): Promise<{ project: ProjectDTO; transaction: ProductStockTransactionDTO }>;

  listJobs(): Promise<PrintJobDTO[]>;
  createJob(input: CreatePrintJobInput): Promise<PrintJobDTO>;
  transitionJob(jobId: string, input: TransitionPrintJobInput): Promise<PrintJobDTO>;
  revertJob(jobId: string): Promise<PrintJobDTO>;

  listPartners(): Promise<SalesPartnerDTO[]>;
  getPartnerDetail(id: string): Promise<PartnerDetailDTO>;
  createPartner(input: CreatePartnerInput): Promise<SalesPartnerDTO>;
  updatePartner(
    id: string,
    patch: Partial<CreatePartnerInput> & { isActive?: boolean },
  ): Promise<SalesPartnerDTO>;
  deletePartner(id: string): Promise<void>;
  deliverToPartner(
    partnerId: string,
    input: CreatePartnerDeliveryInput,
  ): Promise<PartnerDetailDTO>;
  listDeliveries(): Promise<PartnerDeliveryDTO[]>;
  transitionDelivery(
    deliveryId: string,
    input: TransitionDeliveryInput,
  ): Promise<PartnerDeliveryDTO>;
  recordPartnerSale(
    partnerId: string,
    input: RecordPartnerSaleInput,
  ): Promise<PartnerDetailDTO>;
  returnFromPartner(
    partnerId: string,
    input: ReturnPartnerStockInput,
  ): Promise<PartnerDetailDTO>;
  recordPartnerPayment(
    partnerId: string,
    input: RecordPartnerPaymentInput,
  ): Promise<PartnerDetailDTO>;

  getDashboardData(): Promise<DashboardDatasetDTO>;
  getFinanceData(): Promise<FinanceDatasetDTO>;
}
