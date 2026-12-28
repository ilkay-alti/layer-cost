'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { collectAllTags } from '@/lib/catalog/tags';
import { useWorkspace } from '@/hooks/use-workspace';
import type {
  PrinterDTO,
  ProjectDTO,
  ProjectGroupDTO,
  SpoolDTO,
  SupplyItemDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { CalculatorWorkbench } from '@/components/calculator/calculator-workbench';
import { Button, Card } from '@/components/ui/primitives';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { repo, isReady, notifyChanged } = useWorkspace();
  const [data, setData] = useState<{
    project: ProjectDTO;
    settings: UserSettingsDTO;
    printers: PrinterDTO[];
    spools: SpoolDTO[];
    supplies: SupplyItemDTO[];
    projectGroups: ProjectGroupDTO[];
    existingTags: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [project, settings, printers, spools, supplies, projectGroups, projects] =
        await Promise.all([
          repo.getProject(params.id),
          repo.getSettings(),
          repo.listPrinters(),
          repo.listSpools(),
          repo.listSupplies(),
          repo.listProjectGroups(),
          repo.listProjects(),
        ]);
      setData({
        project,
        settings,
        printers,
        spools,
        supplies,
        projectGroups,
        existingTags: collectAllTags(projects).map((t) => t.tag),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Proje yüklenemedi.');
    }
  }, [repo, params.id]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load]);

  if (error) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <Link href="/projects" className="mt-4 inline-block">
          <Button variant="secondary" size="sm">
            Projelere Dön
          </Button>
        </Link>
      </Card>
    );
  }

  if (!data) {
    return <Card className="h-96 animate-pulse bg-zinc-900/60" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Projelere Dön
        </Link>
      </div>

      <CalculatorWorkbench
        settings={data.settings}
        printers={data.printers}
        spools={data.spools}
        supplies={data.supplies}
        projectGroups={data.projectGroups}
        existingTags={data.existingTags}
        initialProject={data.project}
        onCreateProjectGroup={async (input) => {
          const created = await repo.createProjectGroup(input);
          notifyChanged();
          return created;
        }}
        onSaveProject={async (input) => {
          await repo.updateProject(data.project.id, input);
          notifyChanged();
        }}
        onCreateJob={async (input) => {
          await repo.createJob(input);
          notifyChanged();
          router.push('/jobs');
        }}
      />
    </div>
  );
}
