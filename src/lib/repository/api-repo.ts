import type {
  AdjustProductStockInput,
  AdjustSpoolInput,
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
} from './types';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = 'Sunucu hatası oluştu.';
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // JSON olmayan hata gövdesi
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function createApiRepository(): WorkspaceRepository {
  return {
    getSettings: () => apiFetch<UserSettingsDTO>('/api/settings'),
    updateSettings: (patch) =>
      apiFetch<UserSettingsDTO>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),

    listPrinters: () => apiFetch<PrinterDTO[]>('/api/printers'),
    createPrinter: (input: CreatePrinterInput) =>
      apiFetch<PrinterDTO>('/api/printers', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updatePrinter: (id: string, patch) =>
      apiFetch<PrinterDTO>(`/api/printers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    deletePrinter: (id: string) => apiFetch<void>(`/api/printers/${id}`, { method: 'DELETE' }),
    assignAmsSlot: (slotId: string, spoolId: string | null) =>
      apiFetch<PrinterDTO[]>(`/api/ams/slots/${slotId}`, {
        method: 'PATCH',
        body: JSON.stringify({ spoolId }),
      }),

    listSpools: () => apiFetch<SpoolDTO[]>('/api/spools'),
    getSpoolDetail: (id: string) =>
      apiFetch<{ spool: SpoolDTO; transactions: SpoolTransactionDTO[] }>(`/api/spools/${id}`),
    getSpoolByQr: (qrToken: string) =>
      apiFetch<SpoolDTO>(`/api/spools/qr/${encodeURIComponent(qrToken)}`),
    createSpool: (input: CreateSpoolInput) =>
      apiFetch<SpoolDTO>('/api/spools', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateSpool: (id: string, patch) =>
      apiFetch<SpoolDTO>(`/api/spools/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    deleteSpool: (id: string) => apiFetch<void>(`/api/spools/${id}`, { method: 'DELETE' }),
    adjustSpool: (id: string, input: AdjustSpoolInput) =>
      apiFetch<{ spool: SpoolDTO; transaction: SpoolTransactionDTO }>(
        `/api/spools/${id}/adjust`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      ),
    qrQuickAction: (qrToken: string, input: QrQuickActionInput) =>
      apiFetch<{ spool: SpoolDTO; printers?: PrinterDTO[] }>(
        `/api/spools/qr/${encodeURIComponent(qrToken)}`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      ),

    listSupplies: () => apiFetch<SupplyItemDTO[]>('/api/supplies'),
    createSupply: (input: CreateSupplyInput) =>
      apiFetch<SupplyItemDTO>('/api/supplies', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateSupply: (id: string, patch) =>
      apiFetch<SupplyItemDTO>(`/api/supplies/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    deleteSupply: (id: string) => apiFetch<void>(`/api/supplies/${id}`, { method: 'DELETE' }),

    listProjectGroups: () => apiFetch<ProjectGroupDTO[]>('/api/project-groups'),
    createProjectGroup: (input: CreateProjectGroupInput) =>
      apiFetch<ProjectGroupDTO>('/api/project-groups', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateProjectGroup: (id: string, patch) =>
      apiFetch<ProjectGroupDTO>(`/api/project-groups/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    deleteProjectGroup: (id: string) =>
      apiFetch<void>(`/api/project-groups/${id}`, { method: 'DELETE' }),

    listProjects: () => apiFetch<ProjectDTO[]>('/api/projects'),
    getProject: (id: string) => apiFetch<ProjectDTO>(`/api/projects/${id}`),
    getProjectByQr: (qrToken: string) =>
      apiFetch<PartQrPayloadDTO>(`/api/projects/qr/${encodeURIComponent(qrToken)}`),
    createProject: (input: CreateProjectInput) =>
      apiFetch<ProjectDTO>('/api/projects', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updateProject: (id: string, patch) =>
      apiFetch<ProjectDTO>(`/api/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    deleteProject: (id: string) => apiFetch<void>(`/api/projects/${id}`, { method: 'DELETE' }),
    listProjectStockTxs: (projectId: string) =>
      apiFetch<ProductStockTransactionDTO[]>(`/api/projects/${projectId}/stock`),
    adjustProjectStock: (projectId: string, input: AdjustProductStockInput) =>
      apiFetch<{ project: ProjectDTO; transaction: ProductStockTransactionDTO }>(
        `/api/projects/${projectId}/stock`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      ),

    listJobs: () => apiFetch<PrintJobDTO[]>('/api/jobs'),
    createJob: (input: CreatePrintJobInput) =>
      apiFetch<PrintJobDTO>('/api/jobs', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    transitionJob: (jobId: string, input: TransitionPrintJobInput) =>
      apiFetch<PrintJobDTO>(`/api/jobs/${jobId}/transition`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    revertJob: (jobId: string) =>
      apiFetch<PrintJobDTO>(`/api/jobs/${jobId}/revert`, { method: 'POST' }),

    listPartners: () => apiFetch<SalesPartnerDTO[]>('/api/partners'),
    getPartnerDetail: (id: string) => apiFetch<PartnerDetailDTO>(`/api/partners/${id}`),
    createPartner: (input: CreatePartnerInput) =>
      apiFetch<SalesPartnerDTO>('/api/partners', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    updatePartner: (id: string, patch) =>
      apiFetch<SalesPartnerDTO>(`/api/partners/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    deletePartner: (id: string) => apiFetch<void>(`/api/partners/${id}`, { method: 'DELETE' }),
    deliverToPartner: (partnerId: string, input: CreatePartnerDeliveryInput) =>
      apiFetch<PartnerDetailDTO>(`/api/partners/${partnerId}/deliveries`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    listDeliveries: () => apiFetch<PartnerDeliveryDTO[]>('/api/deliveries'),
    transitionDelivery: (deliveryId: string, input: TransitionDeliveryInput) =>
      apiFetch<PartnerDeliveryDTO>(`/api/deliveries/${deliveryId}/transition`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    recordPartnerSale: (partnerId: string, input: RecordPartnerSaleInput) =>
      apiFetch<PartnerDetailDTO>(`/api/partners/${partnerId}/sales`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    returnFromPartner: (partnerId: string, input: ReturnPartnerStockInput) =>
      apiFetch<PartnerDetailDTO>(`/api/partners/${partnerId}/returns`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    recordPartnerPayment: (partnerId: string, input: RecordPartnerPaymentInput) =>
      apiFetch<PartnerDetailDTO>(`/api/partners/${partnerId}/payments`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),

    getDashboardData: () => apiFetch<DashboardDatasetDTO>('/api/dashboard'),
    getFinanceData: () => apiFetch<FinanceDatasetDTO>('/api/finance'),
  };
}
