'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Play,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { buildJobsCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency, formatDateTime, formatDuration, formatGrams } from '@/lib/format';
import type {
  PrintJobDTO,
  TransitionPrintJobInput,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
} from '@/components/ui/primitives';

const STATUS_META: Record<
  PrintJobDTO['status'],
  { label: string; tone: 'default' | 'amber' | 'emerald' | 'red' | 'cyan' }
> = {
  QUEUED: { label: 'Sırada', tone: 'amber' },
  PRINTING: { label: 'Baskıda', tone: 'cyan' },
  COMPLETED: { label: 'Tamamlandı', tone: 'emerald' },
  FAILED: { label: 'Başarısız', tone: 'red' },
  CANCELLED: { label: 'İptal', tone: 'default' },
};

export default function JobsPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [jobs, setJobs] = useState<PrintJobDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [failTarget, setFailTarget] = useState<PrintJobDTO | null>(null);
  const [failPct, setFailPct] = useState(40);
  const [statusFilter, setStatusFilter] = useState<'ALL' | PrintJobDTO['status']>('ALL');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [jobList, s] = await Promise.all([repo.listJobs(), repo.getSettings()]);
      setJobs(jobList);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const handleTransition = async (
    job: PrintJobDTO,
    input: TransitionPrintJobInput,
    successTitle: string,
  ) => {
    setBusyId(job.id);
    setError(null);
    try {
      await repo.transitionJob(job.id, input);
      notifyChanged();
      toast({ title: successTitle, description: job.title });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Baskı durumu güncellenemedi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevert = async (jobId: string) => {
    setBusyId(jobId);
    setError(null);
    try {
      await repo.revertJob(jobId);
      notifyChanged();
      toast({
        title: 'Stok düşümü geri alındı',
        description: 'Harcanan filament ve eklenen mamul stok geri yüklendi.',
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stok düşümü geri alınamadı.');
    } finally {
      setBusyId(null);
    }
  };

  const cur = settings?.currency ?? 'TRY';

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'ALL' && job.status !== statusFilter) return false;
      if (!q) return true;
      const spoolNames = job.spoolUsages.map((u) => u.spoolNameSnapshot).join(' ');
      return `${job.title} ${spoolNames} ${job.notes ?? ''}`.toLowerCase().includes(q);
    });
  }, [jobs, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Baskı Geçmişi & İş Emirleri
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Aktif baskıları ilerletin, tamamlananları mamul stoğa aktarın veya hatalı baskıları
            kısmi düşümle kapatın.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={filteredJobs.length === 0}
            onClick={() => {
              const csv = buildJobsCsv(filteredJobs, cur);
              downloadCsv('layercost-baski-gecmisi.csv', csv);
              toast({
                title: 'CSV indirildi',
                description: `${filteredJobs.length} baskı kaydı Excel uyumlu olarak dışa aktarıldı.`,
              });
            }}
          >
            <Download className="h-4 w-4" />
            CSV İndir
          </Button>
          <Link href="/calculator">
            <Button>Yeni Baskı Kaydet</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-lg border border-zinc-800 bg-zinc-900/80 p-1">
          {(
            [
              ['ALL', `Tümü (${jobs.length})`],
              ['PRINTING', 'Baskıda'],
              ['QUEUED', 'Sırada'],
              ['COMPLETED', 'Tamamlandı'],
              ['FAILED', 'Başarısız'],
              ['CANCELLED', 'İptal'],
            ] as Array<['ALL' | PrintJobDTO['status'], string]>
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === val
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Baskı başlığı, makara veya not ara..."
            className="pl-9 text-xs"
          />
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      {loading ? (
        <Card className="h-64 animate-pulse bg-zinc-900/60" />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="Henüz baskı kaydı yok"
          description="Maliyet hesaplayıcıdan veya projelerinizden ilk baskınızı başlatıp stoktan düşüm yapın."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950/60 text-xs text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Baskı</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">Süre</th>
                  <th className="px-4 py-3">Harcanan</th>
                  <th className="px-4 py-3">COGS</th>
                  <th className="px-4 py-3">Satış</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-500">
                      Seçili filtreye uygun baskı kaydı bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => {
                    const meta = STATUS_META[job.status];
                    const isActive = job.status === 'QUEUED' || job.status === 'PRINTING';
                    return (
                      <tr key={job.id} className="hover:bg-zinc-900/40">
                        <td className="px-4 py-3">
                          <p className="font-medium text-zinc-100">{job.title}</p>
                          <p className="text-xs text-zinc-500">
                            {formatDateTime(job.createdAt)} · {job.quantity} adet
                            {job.productStockAdded > 0 && !job.revertedAt
                              ? ` · +${job.productStockAdded} mamul stok`
                              : ''}
                            {job.spoolUsages.length > 0
                              ? ` · ${job.spoolUsages.map((u) => u.spoolNameSnapshot).join(', ')}`
                              : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <Badge tone={meta.tone}>
                              {meta.label}
                              {job.status === 'FAILED' && job.failureCompletionPct
                                ? ` (%${job.failureCompletionPct})`
                                : ''}
                            </Badge>
                            {job.revertedAt ? <Badge tone="cyan">Geri Alındı</Badge> : null}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-300">
                          {formatDuration(job.actualPrintTimeSeconds)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-200">
                          {formatGrams(job.totalDeductedGrams)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-200">
                          {formatCurrency(job.realizedCogs, cur)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-emerald-400">
                          {job.salePrice !== null ? formatCurrency(job.salePrice, cur) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isActive ? (
                            <div className="flex justify-end gap-1.5">
                              {job.status === 'QUEUED' ? (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={busyId === job.id}
                                  onClick={() =>
                                    void handleTransition(
                                      job,
                                      { nextStatus: 'PRINTING' },
                                      'Baskı başlatıldı',
                                    )
                                  }
                                >
                                  <Play className="h-3.5 w-3.5" />
                                  Başlat
                                </Button>
                              ) : null}
                              <Button
                                size="sm"
                                variant="success"
                                disabled={busyId === job.id}
                                onClick={() =>
                                  void handleTransition(
                                    job,
                                    { nextStatus: 'COMPLETED' },
                                    'Baskı tamamlandı ve mamul stoğa eklendi',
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
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={busyId === job.id}
                                onClick={() =>
                                  void handleTransition(
                                    job,
                                    { nextStatus: 'CANCELLED' },
                                    'Baskı iptal edildi',
                                  )
                                }
                                title="İptal Et"
                              >
                                <XCircle className="h-4 w-4 text-zinc-400 hover:text-red-400" />
                              </Button>
                            </div>
                          ) : (job.stockDeducted || job.productStockAdded > 0) &&
                            !job.revertedAt ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busyId === job.id}
                              onClick={() => void handleRevert(job.id)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Geri Al
                            </Button>
                          ) : (
                            <span className="text-xs text-zinc-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(failTarget)}
        onClose={() => setFailTarget(null)}
        title="Başarısız Baskı Bildir"
        description="Hata anındaki tamamlanma oranına göre yalnızca harcanan filament düşülür; mamul stok artmaz."
      >
        {failTarget ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <Label htmlFor="jobs-fail-pct">Tamamlanma Oranı</Label>
                <span className="font-mono font-bold text-red-300">%{failPct}</span>
              </div>
              <input
                id="jobs-fail-pct"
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
                  void handleTransition(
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
