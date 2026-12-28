'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collectAllTags } from '@/lib/catalog/tags';
import { useWorkspace } from '@/hooks/use-workspace';
import type {
  PrinterDTO,
  ProjectGroupDTO,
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
    projectGroups: ProjectGroupDTO[];
    existingTags: string[];
  } | null>(null);

  const load = useCallback(async () => {
    const [settings, printers, spools, supplies, projectGroups, projects] = await Promise.all([
      repo.getSettings(),
      repo.listPrinters(),
      repo.listSpools(),
      repo.listSupplies(),
      repo.listProjectGroups(),
      repo.listProjects(),
    ]);
    setData({
      settings,
      printers,
      spools,
      supplies,
      projectGroups,
      existingTags: collectAllTags(projects).map((t) => t.tag),
    });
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
          .3mf veya .gcode dosyanızı bırakın; 7 kalemli üretim maliyetini, kâr/satış fiyatını ve
          koleksiyon/etiket bilgilerini canlı yönetin.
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
          projectGroups={data.projectGroups}
          existingTags={data.existingTags}
          onCreateProjectGroup={async (input) => {
            const created = await repo.createProjectGroup(input);
            notifyChanged();
            return created;
          }}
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
