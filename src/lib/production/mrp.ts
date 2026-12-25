import { matchFilamentToSpool } from '@/lib/slicer/color-match';
import type {
  CreatePrintJobInput,
  PrinterDTO,
  PrintJobDTO,
  SpoolDTO,
} from '@/lib/repository/types';

export interface FilamentShortageItem {
  spoolId: string;
  spoolName: string;
  colorHex: string;
  material: SpoolDTO['material'];
  requiredGrams: number;
  availableGrams: number;
  deficitGrams: number;
  alternativeSpool: SpoolDTO | null;
}

export interface JobAvailabilityReport {
  hasShortage: boolean;
  shortages: FilamentShortageItem[];
}

export interface AggregateMrpShortage extends FilamentShortageItem {
  jobCount: number;
}

export interface PrinterMaintenanceStat {
  printerId: string;
  printerName: string;
  totalHours: number;
  completedJobs: number;
  failedJobs: number;
  maintenanceIntervalHours: number;
  hoursInCurrentCycle: number;
  hoursUntilMaintenance: number;
  cycleProgressPct: number;
  lifespanUsedPct: number;
  health: 'OK' | 'SOON' | 'OVERDUE';
}

export function checkJobFilamentAvailability(
  filaments: CreatePrintJobInput['filaments'],
  quantity: number,
  spools: SpoolDTO[],
): JobAvailabilityReport {
  const safeQty = Math.max(1, Math.round(quantity));
  const spoolMap = new Map(spools.map((s) => [s.id, s]));
  const neededBySpool = new Map<string, number>();

  for (const fil of filaments) {
    if (!fil.spoolId) continue;
    const req = Math.round(fil.plannedGrams * safeQty);
    if (req <= 0) continue;
    neededBySpool.set(fil.spoolId, (neededBySpool.get(fil.spoolId) ?? 0) + req);
  }

  const shortages: FilamentShortageItem[] = [];

  for (const [spoolId, requiredGrams] of neededBySpool.entries()) {
    const spool = spoolMap.get(spoolId);
    if (!spool) continue;
    if (spool.remainingGrams >= requiredGrams) continue;

    const deficitGrams = requiredGrams - spool.remainingGrams;
    const candidatePool = spools.filter(
      (s) => s.id !== spool.id && s.remainingGrams >= requiredGrams,
    );
    const alternativeSpool = matchFilamentToSpool(
      { material: spool.material, colorHex: spool.colorHex },
      candidatePool,
    );

    shortages.push({
      spoolId: spool.id,
      spoolName: spool.name,
      colorHex: spool.colorHex,
      material: spool.material,
      requiredGrams,
      availableGrams: spool.remainingGrams,
      deficitGrams,
      alternativeSpool,
    });
  }

  return {
    hasShortage: shortages.length > 0,
    shortages,
  };
}

export function computeAggregateMrpShortages(
  jobs: PrintJobDTO[],
  spools: SpoolDTO[],
): AggregateMrpShortage[] {
  const activeJobs = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'PRINTING');
  const spoolMap = new Map(spools.map((s) => [s.id, s]));
  const demandBySpool = new Map<string, { grams: number; jobIds: Set<string> }>();

  for (const job of activeJobs) {
    for (const usage of job.spoolUsages) {
      if (!usage.spoolId || usage.plannedGrams <= 0) continue;
      const entry = demandBySpool.get(usage.spoolId) ?? { grams: 0, jobIds: new Set<string>() };
      entry.grams += usage.plannedGrams;
      entry.jobIds.add(job.id);
      demandBySpool.set(usage.spoolId, entry);
    }
  }

  const shortages: AggregateMrpShortage[] = [];
  for (const [spoolId, demand] of demandBySpool.entries()) {
    const spool = spoolMap.get(spoolId);
    if (!spool) continue;
    if (spool.remainingGrams >= demand.grams) continue;

    const candidatePool = spools.filter(
      (s) => s.id !== spool.id && s.remainingGrams >= demand.grams,
    );
    const alternativeSpool = matchFilamentToSpool(
      { material: spool.material, colorHex: spool.colorHex },
      candidatePool,
    );

    shortages.push({
      spoolId: spool.id,
      spoolName: spool.name,
      colorHex: spool.colorHex,
      material: spool.material,
      requiredGrams: demand.grams,
      availableGrams: spool.remainingGrams,
      deficitGrams: demand.grams - spool.remainingGrams,
      alternativeSpool,
      jobCount: demand.jobIds.size,
    });
  }

  return shortages.sort((a, b) => b.deficitGrams - a.deficitGrams);
}

export function computePrinterMaintenanceStats(
  printers: PrinterDTO[],
  jobs: PrintJobDTO[],
  maintenanceIntervalHours = 300,
): PrinterMaintenanceStat[] {
  const interval = Math.max(10, maintenanceIntervalHours);

  return printers.map((printer) => {
    const printerJobs = jobs.filter(
      (j) =>
        j.printerId === printer.id &&
        !j.revertedAt &&
        (j.status === 'COMPLETED' || j.status === 'FAILED'),
    );

    const totalSeconds = printerJobs.reduce((sum, j) => sum + j.actualPrintTimeSeconds, 0);
    const totalHours = Number((totalSeconds / 3600).toFixed(1));
    const completedJobs = printerJobs.filter((j) => j.status === 'COMPLETED').length;
    const failedJobs = printerJobs.filter((j) => j.status === 'FAILED').length;

    const hoursInCurrentCycle = Number((totalHours % interval).toFixed(1));
    const hoursUntilMaintenance = Number(
      Math.max(0, interval - hoursInCurrentCycle).toFixed(1),
    );
    const cycleProgressPct = Number(
      Math.min(100, (hoursInCurrentCycle / interval) * 100).toFixed(1),
    );
    const lifespanUsedPct =
      printer.lifespanHours > 0
        ? Number(Math.min(100, (totalHours / printer.lifespanHours) * 100).toFixed(1))
        : 0;

    let health: PrinterMaintenanceStat['health'] = 'OK';
    if (totalHours >= interval && hoursInCurrentCycle < 5) {
      health = 'OVERDUE';
    } else if (cycleProgressPct >= 80) {
      health = 'SOON';
    }

    return {
      printerId: printer.id,
      printerName: printer.name,
      totalHours,
      completedJobs,
      failedJobs,
      maintenanceIntervalHours: interval,
      hoursInCurrentCycle,
      hoursUntilMaintenance,
      cycleProgressPct,
      lifespanUsedPct,
      health,
    };
  });
}
