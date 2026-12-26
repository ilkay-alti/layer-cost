'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Factory,
  Play,
  Plus,
  QrCode,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import {
  computeAggregateMrpShortages,
  computePrinterMaintenanceStats,
} from '@/lib/production/mrp';
import { formatDuration, formatGrams } from '@/lib/format';
import type {
  CreatePrintJobInput,
  PrinterDTO,
  PrintJobDTO,
  ProjectDTO,
  SpoolDTO,
  TransitionPrintJobInput,
} from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, Label, Modal, Select } from '@/components/ui/primitives';

const StartPrintJobDialog = dynamic(
  () => import('@/components/jobs/start-print-job-dialog').then((m) => m.StartPrintJobDialog),
  { ssr: false },
);

export default function ProductionPipelinePage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [jobs, setJobs] = useState<PrintJobDTO[]>([]);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [printers, setPrinters] = useState<PrinterDTO[]>([]);
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [failTarget, setFailTarget] = useState<PrintJobDTO | null>(null);
  const [failPct, setFailPct] = useState(40);
  const [newOrderPickerOpen, setNewOrderPickerOpen] = useState(false);
  const [pickedProjectId, setPickedProjectId] = useState('');
  const [startDialogProject, setStartDialogProject] = useState<ProjectDTO | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [jobList, projectList, printerList, spoolList] = await Promise.all([
        repo.listJobs(),
        repo.listProjects(),
        repo.listPrinters(),
        repo.listSpools(),
      ]);
      setJobs(jobList);
      setProjects(projectList);
      setPrinters(printerList);
      setSpools(spoolList);
      if (projectList[0]) {
        const firstId = projectList[0].id;
        setPickedProjectId((prev) => prev || firstId);
      }
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const columns = useMemo(() => {
    return {
      queued: jobs.filter((j) => j.status === 'QUEUED'),
      printing: jobs.filter((j) => j.status === 'PRINTING'),
      completed: jobs.filter((j) => j.status === 'COMPLETED').slice(0, 8),
      issues: jobs.filter((j) => j.status === 'FAILED' || j.status === 'CANCELLED').slice(0, 6),
    };
  }, [jobs]);

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const printerById = useMemo(() => new Map(printers.map((p) => [p.id, p])), [printers]);
  const mrpShortages = useMemo(
    () => computeAggregateMrpShortages(jobs, spools),
    [jobs, spools],
  );
  const maintenanceStats = useMemo(
    () => computePrinterMaintenanceStats(printers, jobs),
    [printers, jobs],
  );

  const runTransition = async (
    job: PrintJobDTO,
    input: TransitionPrintJobInput,
    okTitle: string,
  ) => {
    setBusyId(job.id);
    try {
      await repo.transitionJob(job.id, input);
      notifyChanged();
      toast({ title: okTitle, description: job.title });
      await load();
    } catch (err) {
      toast({
        title: 'İşlem başarısız',
        description: err instanceof Error ? err.message : 'Durum güncellenemedi.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const buildJobFilaments = (project: ProjectDTO): CreatePrintJobInput['filaments'] =>
    project.filaments.map((f) => {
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

  const renderCard = (job: PrintJobDTO) => {
    const project = job.projectId ? projectById.get(job.projectId) : null;
    const printer = job.printerId ? printerById.get(job.printerId) : null;
    const plannedGrams = job.spoolUsages.reduce((s, u) => s + u.plannedGrams, 0);

    return (
      <div
        key={job.id}
        className="rounded-xl border border-zinc-800/90 bg-zinc-950/80 p-3.5 shadow-sm transition-colors hover:border-zinc-700"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-100">{job.title}</p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              {printer?.name ?? 'Yazıcı'} · {job.quantity} adet ·{' '}
              {formatDuration(job.actualPrintTimeSeconds)}
            </p>
          </div>
          {project ? (
            <Link
              href={`/p/${project.qrToken}`}
              title="Parça QR Ekranını Aç"
              className="rounded-md border border-zinc-800 bg-zinc-900 p-1.5 text-amber-400 hover:border-amber-500/40"
            >
              <QrCode className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
          <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono">
            {job.status === 'COMPLETED' || job.status === 'FAILED'
              ? formatGrams(job.totalDeductedGrams)
              : `~${formatGrams(plannedGrams)}`}
          </span>
          {job.status === 'FAILED' && job.failureCompletionPct ? (
            <Badge tone="red" className="text-[10px]">
              %{job.failureCompletionPct} fire
            </Badge>
          ) : null}
          {job.productStockAdded > 0 && !job.revertedAt ? (
            <Badge tone="emerald" className="text-[10px]">
              +{job.productStockAdded} stok
            </Badge>
          ) : null}
          {job.revertedAt ? (
            <Badge tone="cyan" className="text-[10px]">
              Geri alındı
            </Badge>
          ) : null}
        </div>

        {job.status === 'QUEUED' ? (
          <div className="mt-3 flex gap-1.5">
            <Button
              size="sm"
              className="flex-1"
              disabled={busyId === job.id}
              onClick={() =>
                void runTransition(job, { nextStatus: 'PRINTING' }, 'Baskı başlatıldı')
              }
            >
              <Play className="h-3.5 w-3.5" />
              Baskıya Al
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              disabled={busyId === job.id}
              onClick={() =>
                void runTransition(job, { nextStatus: 'CANCELLED' }, 'İş emri iptal edildi')
              }
              title="İptal"
            >
              <XCircle className="h-4 w-4 text-zinc-400 hover:text-red-400" />
            </Button>
          </div>
        ) : null}

        {job.status === 'PRINTING' ? (
          <div className="mt-3 flex gap-1.5">
            <Button
              size="sm"
              variant="success"
              className="flex-1"
              disabled={busyId === job.id}
              onClick={() =>
                void runTransition(
                  job,
                  { nextStatus: 'COMPLETED' },
                  'Üretim tamamlandı ve mamul stoğa eklendi',
                )
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Tamamla
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busyId === job.id}
              onClick={() => {
                setFailTarget(job);
                setFailPct(40);
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Hata
            </Button>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="amber">Aşama 1 · Üretim</Badge>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-50">
            Üretim Hattı (Kanban)
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Baskı iş emirlerini aşama aşama ilerletin; tamamlanan ürünler otomatik olarak atölye
            mamul stoğuna geçer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/jobs">
            <Button variant="secondary" size="sm">
              Tüm Geçmiş Tablosu
            </Button>
          </Link>
          <Button
            size="sm"
            disabled={projects.length === 0}
            onClick={() => setNewOrderPickerOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Yeni Üretim Emri
          </Button>
        </div>
      </div>

      {/* Aşama Özet Şeridi */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs text-zinc-400">
            <Clock className="h-4 w-4 text-amber-400" />
            Sırada
          </span>
          <span className="font-mono text-xl font-bold text-amber-300">
            {columns.queued.length}
          </span>
        </Card>
        <Card className="flex items-center justify-between border-cyan-500/30 bg-cyan-500/5 p-4">
          <span className="flex items-center gap-2 text-xs text-cyan-300">
            <Factory className="h-4 w-4" />
            Şu An Baskıda
          </span>
          <span className="font-mono text-xl font-bold text-cyan-300">
            {columns.printing.length}
          </span>
        </Card>
        <Card className="flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs text-zinc-400">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Tamamlandı
          </span>
          <span className="font-mono text-xl font-bold text-emerald-400">
            {columns.completed.length}
          </span>
        </Card>
        <Card className="flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs text-zinc-400">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            Hatalı / İptal
          </span>
          <span className="font-mono text-xl font-bold text-red-400">
            {columns.issues.length}
          </span>
        </Card>
      </div>

      {/* Pre-Flight MRP & Yazıcı Bakım Saati Şeridi */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          className={`p-4 ${
            mrpShortages.length > 0 ? 'border-amber-500/40 bg-amber-500/5' : 'border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-200">
              <AlertTriangle
                className={`h-4 w-4 ${
                  mrpShortages.length > 0 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              />
              Pre-Flight MRP (Aktif İşler Stok Kontrolü)
            </h2>
            <Link href="/spools" className="text-[11px] text-amber-400 hover:underline">
              Makaralara Git
            </Link>
          </div>
          {mrpShortages.length === 0 ? (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Sırada ve baskıda olan işler için bağlı makara stoğu yeterli.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {mrpShortages.map((item) => (
                <div
                  key={item.spoolId}
                  className="rounded-lg border border-amber-500/25 bg-zinc-950/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium text-zinc-100">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-zinc-600"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      {item.spoolName}
                      <span className="text-[11px] text-zinc-500">({item.jobCount} iş)</span>
                    </span>
                    <Badge tone="red">-{formatGrams(item.deficitGrams)} eksik</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    Toplam İhtiyaç: {formatGrams(item.requiredGrams)} · Kalan:{' '}
                    {formatGrams(item.availableGrams)}
                  </p>
                  {item.alternativeSpool ? (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-300">
                      <Sparkles className="h-3 w-3" />
                      Alternatif: {item.alternativeSpool.brand} {item.alternativeSpool.name} (
                      {formatGrams(item.alternativeSpool.remainingGrams)})
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-200">
              <Wrench className="h-4 w-4 text-cyan-400" />
              Yazıcı Çalışma Saati & Bakım Durumu
            </h2>
            <Link href="/settings" className="text-[11px] text-zinc-400 hover:text-zinc-200">
              Filo Ayarları
            </Link>
          </div>
          {maintenanceStats.length === 0 ? (
            <p className="mt-2.5 text-xs text-zinc-500">Tanımlı yazıcı bulunamadı.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {maintenanceStats.map((st) => (
                <div key={st.printerId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-200">{st.printerName}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-zinc-400">
                        {st.totalHours} sa ({st.hoursUntilMaintenance} sa kaldı)
                      </span>
                      <Badge
                        tone={
                          st.health === 'OVERDUE'
                            ? 'red'
                            : st.health === 'SOON'
                              ? 'amber'
                              : 'emerald'
                        }
                        className="text-[10px]"
                      >
                        {st.health === 'OVERDUE'
                          ? 'Bakım Zamanı'
                          : st.health === 'SOON'
                            ? 'Yaklaşıyor'
                            : 'Sağlıklı'}
                      </Badge>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full rounded-full ${
                        st.health === 'OVERDUE'
                          ? 'bg-red-500'
                          : st.health === 'SOON'
                            ? 'bg-amber-400'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.max(4, st.cycleProgressPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-72 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-4">
          <Card className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                1. Sırada
              </span>
              <Badge tone="amber">{columns.queued.length}</Badge>
            </div>
            {columns.queued.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                Sırada bekleyen baskı yok.
              </p>
            ) : (
              columns.queued.map(renderCard)
            )}
          </Card>

          <Card className="flex flex-col gap-3 border-cyan-500/30 p-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                2. Baskıda
              </span>
              <Badge tone="cyan">{columns.printing.length}</Badge>
            </div>
            {columns.printing.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">Aktif çalışan baskı yok.</p>
            ) : (
              columns.printing.map(renderCard)
            )}
          </Card>

          <Card className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                3. Tamamlandı (Stoğa Girdi)
              </span>
              <Badge tone="emerald">{columns.completed.length}</Badge>
            </div>
            {columns.completed.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">Henüz tamamlanan yok.</p>
            ) : (
              columns.completed.map(renderCard)
            )}
          </Card>

          <Card className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-red-400">
                Hatalı / İptal
              </span>
              <Badge tone="red">{columns.issues.length}</Badge>
            </div>
            {columns.issues.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">Fire kaydı yok.</p>
            ) : (
              columns.issues.map(renderCard)
            )}
          </Card>
        </div>
      )}

      {/* Parça Seçip Yeni İş Emri Açma Modalı */}
      <Modal
        open={newOrderPickerOpen}
        onClose={() => setNewOrderPickerOpen(false)}
        title="Üretim Emri İçin Parça Seç"
        description="Hangi parçayı üretime almak istiyorsunuz?"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="prod-pick">Parça / Proje</Label>
            <Select
              id="prod-pick"
              value={pickedProjectId}
              onChange={(e) => setPickedProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Atölye Stoğu: {p.warehouseStockQty} ad.)
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewOrderPickerOpen(false)}>
              Vazgeç
            </Button>
            <Button
              onClick={() => {
                const found = projects.find((p) => p.id === pickedProjectId);
                if (!found) return;
                setNewOrderPickerOpen(false);
                setStartDialogProject(found);
              }}
            >
              Devam Et
            </Button>
          </div>
        </div>
      </Modal>

      {startDialogProject ? (
        <StartPrintJobDialog
          open={Boolean(startDialogProject)}
          onClose={() => setStartDialogProject(null)}
          defaultTitle={startDialogProject.name}
          projectId={startDialogProject.id}
          printerId={startDialogProject.printerId}
          printTimeSeconds={startDialogProject.printTimeSeconds}
          unitCogs={startDialogProject.calculatedCogs}
          unitSalePrice={startDialogProject.suggestedRetailPrice}
          filaments={buildJobFilaments(startDialogProject)}
          spools={spools}
          onSubmit={async (input) => {
            await repo.createJob(input);
            notifyChanged();
            toast({ title: 'Üretim emri açıldı', description: input.title });
            await load();
          }}
        />
      ) : null}

      <Modal
        open={Boolean(failTarget)}
        onClose={() => setFailTarget(null)}
        title="Hatalı Baskı Bildir"
        description="Hata anındaki tamamlanma oranına göre yalnızca harcanan filament düşülür; mamul stok artmaz."
      >
        {failTarget ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <Label htmlFor="prod-fail-pct">Tamamlanma Oranı</Label>
                <span className="font-mono font-bold text-red-300">%{failPct}</span>
              </div>
              <input
                id="prod-fail-pct"
                type="range"
                min={1}
                max={100}
                value={failPct}
                onChange={(e) => setFailPct(Number.parseInt(e.target.value, 10))}
                className="w-full accent-red-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setFailTarget(null)}>
                Vazgeç
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  const target = failTarget;
                  setFailTarget(null);
                  void runTransition(
                    target,
                    { nextStatus: 'FAILED', failureCompletionPct: failPct },
                    `Başarısız (%${failPct}) kaydedildi`,
                  );
                }}
              >
                Hatayı Kaydet
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
