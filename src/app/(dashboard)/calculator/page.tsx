'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '@/hooks/use-workspace';
import type {
  PrinterDTO,
  SpoolDTO,
  SupplyItemDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { CalculatorWorkbench } from '@/components/calculator/calculator-workbench';
import { Card } from '@/components/ui/primitives';

export default function CalculatorPage() {
  const router = useRouter();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [data, setData] = useState<{
    settings: UserSettingsDTO;
    printers: PrinterDTO[];
    spools: SpoolDTO[];
    supplies: SupplyItemDTO[];
  } | null>(null);

  const load = useCallback(async () => {
    const [settings, printers, spools, supplies] = await Promise.all([
      repo.getSettings(),
      repo.listPrinters(),
      repo.listSpools(),
      repo.listSupplies(),
    ]);
    setData({ settings, printers, spools, supplies });
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Maliyet Hesaplayıcı</h1>
        <p className="mt-1 text-sm text-zinc-400">
          .3mf veya .gcode dosyanızı bırakın; 7 kalemli üretim maliyetini ve kâr/satış fiyatını
          canlı görün.
        </p>
      </div>

      {!data ? (
        <Card className="h-96 animate-pulse bg-zinc-900/60" />
      ) : (
        <CalculatorWorkbench
          settings={data.settings}
          printers={data.printers}
          spools={data.spools}
          supplies={data.supplies}
          onSaveProject={async (input) => {
            await repo.createProject(input);
            notifyChanged();
          }}
          onCreateJob={async (input) => {
            await repo.createJob(input);
            notifyChanged();
            router.push('/jobs');
          }}
        />
      )}
    </div>
  );
}
