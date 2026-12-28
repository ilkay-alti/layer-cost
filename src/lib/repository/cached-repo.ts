import type { WorkspaceRepository } from './types';

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

export interface CachedWorkspaceRepository extends WorkspaceRepository {
  invalidateAll(): void;
}

export function createCachedRepository(
  inner: WorkspaceRepository,
  options?: { ttlMs?: number; now?: () => number },
): CachedWorkspaceRepository {
  const ttlMs = options?.ttlMs ?? 20_000;
  const now = options?.now ?? (() => Date.now());

  const cache = new Map<string, CacheEntry>();
  const inFlight = new Map<string, Promise<unknown>>();

  const setCache = (key: string, value: unknown) => {
    cache.set(key, { value, expiresAt: now() + ttlMs });
  };

  const cachedRead = <T>(key: string, loader: () => Promise<T>): Promise<T> => {
    const existing = cache.get(key);
    if (existing && now() < existing.expiresAt) {
      return Promise.resolve(existing.value as T);
    }

    const pending = inFlight.get(key);
    if (pending) {
      return pending as Promise<T>;
    }

    const promise = loader()
      .then((result) => {
        setCache(key, result);
        return result;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  };

  const invalidate = (...prefixes: string[]) => {
    for (const key of cache.keys()) {
      if (prefixes.some((prefix) => key === prefix || key.startsWith(prefix))) {
        cache.delete(key);
      }
    }
  };

  const invalidateAll = () => {
    cache.clear();
  };

  return {
    invalidateAll,

    getSettings: () => cachedRead('settings', () => inner.getSettings()),
    updateSettings: async (patch) => {
      const res = await inner.updateSettings(patch);
      invalidate('settings', 'spools', 'spool:', 'spoolQr:', 'dashboard', 'finance');
      setCache('settings', res);
      return res;
    },

    listPrinters: () => cachedRead('printers', () => inner.listPrinters()),
    createPrinter: async (input) => {
      const res = await inner.createPrinter(input);
      invalidate('printers', 'dashboard');
      return res;
    },
    updatePrinter: async (id, patch) => {
      const res = await inner.updatePrinter(id, patch);
      invalidate('printers', 'dashboard');
      return res;
    },
    deletePrinter: async (id) => {
      await inner.deletePrinter(id);
      invalidate('printers', 'dashboard');
    },
    assignAmsSlot: async (slotId, spoolId) => {
      const res = await inner.assignAmsSlot(slotId, spoolId);
      invalidate('printers', 'dashboard');
      setCache('printers', res);
      return res;
    },

    listSpools: () => cachedRead('spools', () => inner.listSpools()),
    getSpoolDetail: (id) => cachedRead(`spool:${id}`, () => inner.getSpoolDetail(id)),
    getSpoolByQr: (qrToken) =>
      cachedRead(`spoolQr:${qrToken}`, () => inner.getSpoolByQr(qrToken)),
    createSpool: async (input) => {
      const res = await inner.createSpool(input);
      invalidate('spools', 'dashboard', 'finance');
      return res;
    },
    updateSpool: async (id, patch) => {
      const res = await inner.updateSpool(id, patch);
      invalidate('spools', `spool:${id}`, 'spoolQr:', 'dashboard', 'finance');
      return res;
    },
    deleteSpool: async (id) => {
      await inner.deleteSpool(id);
      invalidate('spools', `spool:${id}`, 'spoolQr:', 'printers', 'dashboard', 'finance');
    },
    adjustSpool: async (id, input) => {
      const res = await inner.adjustSpool(id, input);
      invalidate('spools', `spool:${id}`, 'spoolQr:', 'dashboard', 'finance');
      return res;
    },
    qrQuickAction: async (qrToken, input) => {
      const res = await inner.qrQuickAction(qrToken, input);
      invalidate('spools', 'spool:', `spoolQr:${qrToken}`, 'printers', 'dashboard', 'finance');
      return res;
    },

    listSupplies: () => cachedRead('supplies', () => inner.listSupplies()),
    createSupply: async (input) => {
      const res = await inner.createSupply(input);
      invalidate('supplies', 'dashboard');
      return res;
    },
    updateSupply: async (id, patch) => {
      const res = await inner.updateSupply(id, patch);
      invalidate('supplies', 'dashboard');
      return res;
    },
    deleteSupply: async (id) => {
      await inner.deleteSupply(id);
      invalidate('supplies', 'dashboard');
    },

    listProjectGroups: () => cachedRead('projectGroups', () => inner.listProjectGroups()),
    createProjectGroup: async (input) => {
      const res = await inner.createProjectGroup(input);
      invalidate('projectGroups', 'projects', 'project:', 'dashboard');
      return res;
    },
    updateProjectGroup: async (id, patch) => {
      const res = await inner.updateProjectGroup(id, patch);
      invalidate('projectGroups', 'projects', 'project:', 'projectQr:', 'dashboard');
      return res;
    },
    deleteProjectGroup: async (id) => {
      await inner.deleteProjectGroup(id);
      invalidate('projectGroups', 'projects', 'project:', 'projectQr:', 'dashboard');
    },

    listProjects: () => cachedRead('projects', () => inner.listProjects()),
    getProject: (id) => cachedRead(`project:${id}`, () => inner.getProject(id)),
    getProjectByQr: (qrToken) =>
      cachedRead(`projectQr:${qrToken}`, () => inner.getProjectByQr(qrToken)),
    createProject: async (input) => {
      const res = await inner.createProject(input);
      invalidate('projects', 'projectGroups', 'dashboard', 'finance');
      return res;
    },
    updateProject: async (id, patch) => {
      const res = await inner.updateProject(id, patch);
      invalidate(
        'projects',
        'projectGroups',
        `project:${id}`,
        'projectQr:',
        'dashboard',
        'finance',
      );
      return res;
    },
    deleteProject: async (id) => {
      await inner.deleteProject(id);
      invalidate(
        'projects',
        'projectGroups',
        `project:${id}`,
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
    },
    listProjectStockTxs: (projectId) =>
      cachedRead(`projectStock:${projectId}`, () => inner.listProjectStockTxs(projectId)),
    adjustProjectStock: async (projectId, input) => {
      const res = await inner.adjustProjectStock(projectId, input);
      invalidate(
        'projects',
        `project:${projectId}`,
        'projectQr:',
        `projectStock:${projectId}`,
        'dashboard',
        'finance',
      );
      return res;
    },

    listJobs: () => cachedRead('jobs', () => inner.listJobs()),
    createJob: async (input) => {
      const res = await inner.createJob(input);
      invalidate(
        'jobs',
        'spools',
        'spool:',
        'spoolQr:',
        'projects',
        'project:',
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
      return res;
    },
    transitionJob: async (jobId, input) => {
      const res = await inner.transitionJob(jobId, input);
      invalidate(
        'jobs',
        'spools',
        'spool:',
        'spoolQr:',
        'projects',
        'project:',
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
      return res;
    },
    revertJob: async (jobId) => {
      const res = await inner.revertJob(jobId);
      invalidate(
        'jobs',
        'spools',
        'spool:',
        'spoolQr:',
        'projects',
        'project:',
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
      return res;
    },

    listPartners: () => cachedRead('partners', () => inner.listPartners()),
    getPartnerDetail: (id) => cachedRead(`partner:${id}`, () => inner.getPartnerDetail(id)),
    createPartner: async (input) => {
      const res = await inner.createPartner(input);
      invalidate('partners', 'dashboard', 'finance');
      return res;
    },
    updatePartner: async (id, patch) => {
      const res = await inner.updatePartner(id, patch);
      invalidate('partners', `partner:${id}`, 'dashboard', 'finance');
      return res;
    },
    deletePartner: async (id) => {
      await inner.deletePartner(id);
      invalidate('partners', `partner:${id}`, 'deliveries', 'dashboard', 'finance');
    },
    deliverToPartner: async (partnerId, input) => {
      const res = await inner.deliverToPartner(partnerId, input);
      invalidate(
        'partners',
        `partner:${partnerId}`,
        'deliveries',
        'projects',
        'project:',
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
      setCache(`partner:${partnerId}`, res);
      return res;
    },
    listDeliveries: () => cachedRead('deliveries', () => inner.listDeliveries()),
    transitionDelivery: async (deliveryId, input) => {
      const res = await inner.transitionDelivery(deliveryId, input);
      invalidate(
        'deliveries',
        'partners',
        'partner:',
        'projects',
        'project:',
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
      return res;
    },
    recordPartnerSale: async (partnerId, input) => {
      const res = await inner.recordPartnerSale(partnerId, input);
      invalidate('partners', `partner:${partnerId}`, 'projectQr:', 'dashboard', 'finance');
      setCache(`partner:${partnerId}`, res);
      return res;
    },
    returnFromPartner: async (partnerId, input) => {
      const res = await inner.returnFromPartner(partnerId, input);
      invalidate(
        'partners',
        `partner:${partnerId}`,
        'projects',
        'project:',
        'projectQr:',
        'projectStock:',
        'dashboard',
        'finance',
      );
      setCache(`partner:${partnerId}`, res);
      return res;
    },
    recordPartnerPayment: async (partnerId, input) => {
      const res = await inner.recordPartnerPayment(partnerId, input);
      invalidate('partners', `partner:${partnerId}`, 'dashboard', 'finance');
      setCache(`partner:${partnerId}`, res);
      return res;
    },

    getDashboardData: () =>
      cachedRead('dashboard', async () => {
        const data = await inner.getDashboardData();
        setCache('settings', data.settings);
        setCache('spools', data.spools);
        setCache('printers', data.printers);
        setCache('jobs', data.jobs);
        setCache('projects', data.projects);
        setCache('partners', data.partners);
        setCache('deliveries', data.deliveries);
        setCache('supplies', data.supplies);
        return data;
      }),

    getFinanceData: () => cachedRead('finance', () => inner.getFinanceData()),
  };
}
