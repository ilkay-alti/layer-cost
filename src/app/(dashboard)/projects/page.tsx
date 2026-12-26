'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Box, Calculator, Copy, Play, Plus, QrCode, Smartphone, Trash2 } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency, formatDuration, formatGrams } from '@/lib/format';
import type {
  CreatePrintJobInput,
  ProjectDTO,
  SpoolDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

const StartPrintJobDialog = dynamic(
  () => import('@/components/jobs/start-print-job-dialog').then((m) => m.StartPrintJobDialog),
  { ssr: false },
);

const PartQrLabelDialog = dynamic(
  () => import('@/components/projects/part-qr-label-dialog').then((m) => m.PartQrLabelDialog),
  { ssr: false },
);

export default function ProjectsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [printTarget, setPrintTarget] = useState<ProjectDTO | null>(null);
  const [qrProjects, setQrProjects] = useState<ProjectDTO[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, spoolList, s] = await Promise.all([
        repo.listProjects(),
        repo.listSpools(),
        repo.getSettings(),
      ]);
      setProjects(list);
      setSpools(spoolList);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const handleClone = async (project: ProjectDTO) => {
    await repo.createProject({
      printerId: project.printerId,
      name: `${project.name} (Kopya)`,
      description: project.description,
      sourceFileName: project.sourceFileName,
      sourceFileType: project.sourceFileType,
      selectedPlateIndex: project.selectedPlateIndex,
      plateCount: project.plateCount,
      plateName: project.plateName,
      slicerPrinterModelId: project.slicerPrinterModelId,
      nozzleDiameterMm: project.nozzleDiameterMm,
      thumbnailDataUrl: project.thumbnailDataUrl,
      printTimeSeconds: project.printTimeSeconds,
      totalWeightGrams: project.totalWeightGrams,
      flushWeightGrams: project.flushWeightGrams,
      failureRatePct: project.failureRatePct,
      laborMinutes: project.laborMinutes,
      hourlyLaborRate: project.hourlyLaborRate,
      electricityRatePerKwh: project.electricityRatePerKwh,
      targetProfitMarginPct: project.targetProfitMarginPct,
      marketplaceFeePct: project.marketplaceFeePct,
      vatPct: project.vatPct,
      marketplaceFeeOnGross: project.marketplaceFeeOnGross,
      calculatedCogs: project.calculatedCogs,
      suggestedRetailPrice: project.suggestedRetailPrice,
      estimatedNetProfit: project.estimatedNetProfit,
      filaments: project.filaments.map(({ id: _id, ...rest }) => rest),
      bomItems: project.bomItems.map(({ id: _id, ...rest }) => rest),
    });
    notifyChanged();
    toast({ title: 'Proje klonlandı', description: `${project.name} (Kopya) oluşturuldu.` });
    await load();
  };

  const buildJobFilaments = (project: ProjectDTO): CreatePrintJobInput['filaments'] => {
    return project.filaments.map((f) => {
      const linked = f.spoolId ? spools.find((s) => s.id === f.spoolId) : undefined;
      const pricePerKg =
        linked && linked.initialWeightGrams > 0
          ? (linked.purchasePrice / linked.initialWeightGrams) * 1000
          : f.fallbackPricePerKg;
      return {
        spoolId: f.spoolId,
        spoolNameSnapshot: linked ? linked.name : `${f.material} (${f.colorHex})`,
        plannedGrams: f.modelGrams + f.flushGrams,
        unitCostPerGram: Number((pricePerKg / 1000).toFixed(5)),
      };
    });
  };

  const cur = settings?.currency ?? 'TRY';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Projeler & Mamul Ürün Stoğu
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Maliyet reçeteleri, atölyedeki hazır parça stokları ve üretim akışı QR etiketleri.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={projects.length === 0}
            onClick={() => setQrProjects(projects)}
          >
            <QrCode className="h-4 w-4" />
            Toplu Parça QR ({projects.length})
          </Button>
          <Link href="/calculator">
            <Button>
              <Plus className="h-4 w-4" />
              Yeni Proje Hesapla
            </Button>
          </Link>
        </div>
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
                <Badge
                  tone={project.warehouseStockQty <= project.minStockQty ? 'amber' : 'emerald'}
                  className="absolute left-2.5 top-2.5 text-[10px]"
                >
                  Stok: {project.warehouseStockQty} adet
                </Badge>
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

                <div className="mt-4 space-y-2.5 pt-2">
                  <div className="flex items-center justify-between">
                    <Badge tone="emerald">
                      Net Kâr: {formatCurrency(project.estimatedNetProfit, cur)}
                    </Badge>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setQrProjects([project])}
                        title="Parça QR Etiketi"
                      >
                        <QrCode className="h-4 w-4 text-amber-400" />
                      </Button>
                      <Link href={`/p/${project.qrToken}`}>
                        <Button size="icon" variant="ghost" title="Parça QR Akışını Aç">
                          <Smartphone className="h-4 w-4 text-cyan-400" />
                        </Button>
                      </Link>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleClone(project)}
                        title="Projeyi klonla"
                      >
                        <Copy className="h-4 w-4 text-zinc-400 hover:text-zinc-100" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          await repo.deleteProject(project.id);
                          notifyChanged();
                          toast({ title: 'Proje silindi', tone: 'info' });
                          await load();
                        }}
                        title="Projeyi sil"
                      >
                        <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/projects/${project.id}`}>
                      <Button size="sm" variant="secondary" className="w-full">
                        Düzenle
                      </Button>
                    </Link>
                    <Button size="sm" onClick={() => setPrintTarget(project)}>
                      <Play className="h-3.5 w-3.5" />
                      Baskı Başlat
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {printTarget ? (
        <StartPrintJobDialog
          open={Boolean(printTarget)}
          onClose={() => setPrintTarget(null)}
          defaultTitle={printTarget.name}
          projectId={printTarget.id}
          printerId={printTarget.printerId}
          printTimeSeconds={printTarget.printTimeSeconds}
          unitCogs={printTarget.calculatedCogs}
          unitSalePrice={printTarget.suggestedRetailPrice}
          filaments={buildJobFilaments(printTarget)}
          spools={spools}
          onSubmit={async (input) => {
            await repo.createJob(input);
            notifyChanged();
            toast({
              title: 'Baskı kaydı oluşturuldu',
              description: `${input.title} için stoktan düşüm yapıldı.`,
            });
            router.push('/jobs');
          }}
        />
      ) : null}

      {qrProjects.length > 0 ? (
        <PartQrLabelDialog
          projects={qrProjects}
          open={qrProjects.length > 0}
          onClose={() => setQrProjects([])}
        />
      ) : null}
    </div>
  );
}
