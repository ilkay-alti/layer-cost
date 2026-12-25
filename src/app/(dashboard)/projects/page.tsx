'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Box, Calculator, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency, formatDuration, formatGrams } from '@/lib/format';
import type { ProjectDTO, UserSettingsDTO } from '@/lib/repository/types';
import { Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

export default function ProjectsPage() {
  const { repo, refreshTrigger, notifyChanged } = useWorkspace();
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, s] = await Promise.all([repo.listProjects(), repo.getSettings()]);
      setProjects(list);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    void load();
  }, [load, refreshTrigger]);

  const cur = settings?.currency ?? 'TRY';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Projeler</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Kaydedilmiş maliyet reçeteleri, BOM listeleri ve tekrarlanan baskı şablonları.
          </p>
        </div>
        <Link href="/calculator">
          <Button>
            <Plus className="h-4 w-4" />
            Yeni Proje Hesapla
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-60 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<Calculator className="h-6 w-6" />}
          title="Henüz kayıtlı proje yok"
          description="Bir .3mf veya .gcode dosyasını analiz edip ilk maliyet reçetenizi kaydedin."
          action={
            <Link href="/calculator">
              <Button>Hesaplayıcıya Git</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id} className="flex flex-col overflow-hidden">
              <div className="relative flex h-36 items-center justify-center border-b border-zinc-800 bg-zinc-950">
                {project.thumbnailDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={project.thumbnailDataUrl}
                    alt={project.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-zinc-600">
                    <Box className="h-10 w-10" />
                    <div className="flex gap-1.5">
                      {project.filaments.map((f, idx) => (
                        <span
                          key={idx}
                          className="h-3.5 w-3.5 rounded-full border border-zinc-600"
                          style={{ backgroundColor: f.colorHex }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <Badge tone="default" className="absolute right-2.5 top-2.5 text-[10px]">
                  {project.sourceFileType === 'THREE_MF'
                    ? '.3mf'
                    : project.sourceFileType === 'GCODE'
                      ? '.gcode'
                      : 'Manuel'}
                </Badge>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <Link
                    href={`/projects/${project.id}`}
                    className="text-base font-semibold text-zinc-100 hover:text-amber-300"
                  >
                    {project.name}
                  </Link>
                  <p className="mt-1 text-xs text-zinc-400">
                    {formatDuration(project.printTimeSeconds)} ·{' '}
                    {formatGrams(project.totalWeightGrams)} · {project.filaments.length} renk
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs">
                    <div>
                      <span className="block text-zinc-500">COGS</span>
                      <span className="font-mono font-semibold text-zinc-200">
                        {formatCurrency(project.calculatedCogs, cur)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-zinc-500">Satış Fiyatı</span>
                      <span className="font-mono font-semibold text-amber-300">
                        {formatCurrency(project.suggestedRetailPrice, cur)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between pt-2">
                  <Badge tone="emerald">
                    Net Kâr: {formatCurrency(project.estimatedNetProfit, cur)}
                  </Badge>
                  <div className="flex gap-1">
                    <Link href={`/projects/${project.id}`}>
                      <Button size="sm" variant="secondary">
                        Aç
                      </Button>
                    </Link>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await repo.deleteProject(project.id);
                        notifyChanged();
                        await load();
                      }}
                      title="Projeyi sil"
                    >
                      <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
