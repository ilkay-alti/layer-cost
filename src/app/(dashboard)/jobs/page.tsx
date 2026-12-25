'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, History, RotateCcw } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { buildJobsCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency, formatDateTime, formatDuration, formatGrams } from '@/lib/format';
import type { PrintJobDTO, UserSettingsDTO } from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

const STATUS_META: Record<
  PrintJobDTO['status'],
  { label: string; tone: 'default' | 'amber' | 'emerald' | 'red' | 'cyan' }
> = {
  QUEUED: { label: 'Sırada', tone: 'default' },
  PRINTING: { label: 'Basılıyor', tone: 'cyan' },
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

  const handleRevert = async (jobId: string) => {
    setBusyId(jobId);
    setError(null);
    try {
      await repo.revertJob(jobId);
      notifyChanged();
      toast({
        title: 'Stok düşümü geri alındı',
        description: 'Harcanan filament gramajı makaralara iade edildi.',
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stok düşümü geri alınamadı.');
    } finally {
      setBusyId(null);
    }
  };

  const cur = settings?.currency ?? 'TRY';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Baskı Geçmişi</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Tamamlanan ve başarısız baskı kayıtları. Dilerseniz stok düşümünü tek tıkla geri
            alabilirsiniz.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={jobs.length === 0}
            onClick={() => {
              const csv = buildJobsCsv(jobs, cur);
              downloadCsv('layercost-baski-gecmisi.csv', csv);
              toast({
                title: 'CSV indirildi',
                description: `${jobs.length} baskı kaydı Excel uyumlu olarak dışa aktarıldı.`,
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
                {jobs.map((job) => {
                  const meta = STATUS_META[job.status];
                  return (
                    <tr key={job.id} className="hover:bg-zinc-900/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-100">{job.title}</p>
                        <p className="text-xs text-zinc-500">
                          {formatDateTime(job.createdAt)} · {job.quantity} adet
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
                        {job.stockDeducted && !job.revertedAt ? (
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
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
