'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Disc3,
  Factory,
  Store,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency, formatGrams } from '@/lib/format';
import type {
  PartnerDeliveryDTO,
  PrinterDTO,
  PrintJobDTO,
  ProjectDTO,
  SalesPartnerDTO,
  SpoolDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { Badge, Button, Card, ProgressBar } from '@/components/ui/primitives';

const DashboardCharts = dynamic(
  () => import('@/components/charts/dashboard-charts').then((m) => m.DashboardCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="h-72 animate-pulse bg-zinc-900/60" />
        <Card className="h-72 animate-pulse bg-zinc-900/60" />
      </div>
    ),
  },
);

export default function DashboardPage() {
  const { repo, isReady, refreshTrigger } = useWorkspace();
  const [data, setData] = useState<{
    settings: UserSettingsDTO;
    spools: SpoolDTO[];
    printers: PrinterDTO[];
    jobs: PrintJobDTO[];
    projects: ProjectDTO[];
    partners: SalesPartnerDTO[];
    deliveries: PartnerDeliveryDTO[];
  } | null>(null);

  const load = useCallback(async () => {
    const [settings, spools, printers, jobs, projects, partners, deliveries] =
      await Promise.all([
        repo.getSettings(),
        repo.listSpools(),
        repo.listPrinters(),
        repo.listJobs(),
        repo.listProjects(),
        repo.listPartners(),
        repo.listDeliveries(),
      ]);
    setData({ settings, spools, printers, jobs, projects, partners, deliveries });
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const metrics = useMemo(() => {
    if (!data) return null;
    const activeSpools = data.spools.filter((s) => s.status !== 'ARCHIVED');
    const totalGrams = activeSpools.reduce((sum, s) => sum + s.remainingGrams, 0);
    const inventoryValue = activeSpools.reduce((sum, s) => {
      const unitCost = s.initialWeightGrams > 0 ? s.purchasePrice / s.initialWeightGrams : 0;
      return sum + unitCost * s.remainingGrams;
    }, 0);
    const criticalSpools = activeSpools.filter(
      (s) => s.status === 'LOW' || s.status === 'EMPTY',
    );
    const totalRevenue = data.jobs
      .filter((j) => j.status === 'COMPLETED' && !j.revertedAt && j.salePrice !== null)
      .reduce((sum, j) => sum + (j.salePrice ?? 0), 0);
    const totalCogs = data.jobs
      .filter((j) => !j.revertedAt)
      .reduce((sum, j) => sum + j.realizedCogs, 0);
    const netProfit = totalRevenue - totalCogs;

    const materialMap = new Map<string, number>();
    for (const s of activeSpools) {
      materialMap.set(s.material, (materialMap.get(s.material) ?? 0) + s.remainingGrams);
    }
    const materialData = Array.from(materialMap.entries())
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);

    const recentJobsChart = data.jobs
      .slice(0, 6)
      .reverse()
      .map((j) => ({
        name: j.title.length > 14 ? `${j.title.slice(0, 14)}…` : j.title,
        Maliyet: Number(j.realizedCogs.toFixed(2)),
        Satış: Number((j.salePrice ?? 0).toFixed(2)),
      }));

    const warehouseFinishedQty = data.projects.reduce((sum, p) => sum + p.warehouseStockQty, 0);
    const partnerFinishedQty = data.partners.reduce(
      (sum, p) => sum + p.summary.currentStockQty,
      0,
    );
    const partnerPendingReceivable = data.partners.reduce(
      (sum, p) => sum + p.summary.pendingReceivable,
      0,
    );
    const activePrintsCount = data.jobs.filter(
      (j) => j.status === 'PRINTING' || j.status === 'QUEUED',
    ).length;
    const activeDeliveriesCount = data.deliveries.filter(
      (d) => d.status === 'PREPARING' || d.status === 'IN_TRANSIT',
    ).length;

    return {
      totalGrams,
      inventoryValue,
      criticalSpools,
      netProfit,
      materialData,
      recentJobsChart,
      warehouseFinishedQty,
      partnerFinishedQty,
      partnerPendingReceivable,
      activePrintsCount,
      activeDeliveriesCount,
    };
  }, [data]);

  if (!data || !metrics) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="h-28 animate-pulse bg-zinc-900/60" />
        ))}
      </div>
    );
  }

  const cur = data.settings.currency;
  const spoolById = new Map(data.spools.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Kontrol Paneli</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Filament envanteriniz, kritik stok uyarıları ve üretim kârlılığınıza genel bakış.
          </p>
        </div>
        <Link href="/calculator">
          <Button>
            <Calculator className="h-4 w-4" />
            Yeni .3mf Analiz Et
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-medium">Toplam Stok Değeri</span>
            <Wallet className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-50">
            {formatCurrency(metrics.inventoryValue, cur)}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-medium">Kalan Toplam Filament</span>
            <Disc3 className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-50">
            {formatGrams(metrics.totalGrams)}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-medium">Kritik / Biten Makara</span>
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-50">
            {metrics.criticalSpools.length} adet
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-medium">Gerçekleşen Net Kâr</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold ${
              metrics.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatCurrency(metrics.netProfit, cur)}
          </p>
        </Card>
      </div>

      {/* 3 Aşamalı Operasyon Hattı: Üretim → Dağıtım → Teslimat */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Link href="/production">
          <Card className="flex items-center justify-between p-5 transition-colors hover:border-cyan-500/40">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <Factory className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  1. Üretim Hattı
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-zinc-50">
                  {metrics.activePrintsCount} aktif · {metrics.warehouseFinishedQty} hazır stok
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-zinc-500" />
          </Card>
        </Link>

        <Link href="/partners">
          <Card className="flex items-center justify-between border-amber-500/25 bg-amber-500/5 p-5 transition-colors hover:border-amber-500/50">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  2. Dağıtım & Bayiler
                </p>
                <p className="mt-0.5 font-mono text-base font-extrabold text-amber-300">
                  {metrics.partnerFinishedQty} rafta ·{' '}
                  {formatCurrency(metrics.partnerPendingReceivable, cur)}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-amber-400" />
          </Card>
        </Link>

        <Link href="/deliveries">
          <Card className="flex items-center justify-between p-5 transition-colors hover:border-emerald-500/40">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Truck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  3. Teslimat & Sevkiyat
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-zinc-50">
                  {metrics.activeDeliveriesCount} aktif sevkiyat
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-zinc-500" />
          </Card>
        </Link>
      </div>

      <DashboardCharts
        materialData={metrics.materialData}
        recentJobsChart={metrics.recentJobsChart}
        currency={cur}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">Kritik Stok Uyarıları</h2>
            <Link
              href="/spools"
              className="flex items-center gap-1 text-xs text-amber-400 hover:underline"
            >
              Tümü <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {metrics.criticalSpools.length === 0 ? (
            <p className="text-sm text-zinc-400">Tüm makaralarınız güvenli stok seviyesinde.</p>
          ) : (
            <div className="space-y-3">
              {metrics.criticalSpools.map((spool) => (
                <Link
                  key={spool.id}
                  href={`/spools/${spool.id}`}
                  className="block rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 transition-colors hover:border-amber-500/40"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-4 rounded-full border border-zinc-600"
                        style={{ backgroundColor: spool.colorHex }}
                      />
                      <span className="text-sm font-medium text-zinc-100">{spool.name}</span>
                    </div>
                    <Badge tone={spool.status === 'EMPTY' ? 'red' : 'amber'}>
                      {formatGrams(spool.remainingGrams)}
                    </Badge>
                  </div>
                  <ProgressBar
                    value={spool.remainingGrams}
                    max={spool.initialWeightGrams}
                    color={spool.status === 'EMPTY' ? '#ef4444' : '#f59e0b'}
                  />
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">Sanal AMS Özeti</h2>
            <Link
              href="/ams"
              className="flex items-center gap-1 text-xs text-amber-400 hover:underline"
            >
              Yönet <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-4">
            {data.printers.map((printer) => (
              <div key={printer.id} className="space-y-2">
                <p className="text-xs font-medium text-zinc-300">{printer.name}</p>
                {printer.amsUnits
                  .filter((u) => u.type === 'AMS')
                  .map((unit) => (
                    <div
                      key={unit.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2"
                    >
                      <span className="text-xs text-zinc-400">{unit.name}</span>
                      <div className="flex gap-2">
                        {unit.slots.map((slot) => {
                          const spool = slot.spoolId ? spoolById.get(slot.spoolId) : null;
                          return (
                            <div
                              key={slot.id}
                              title={
                                spool
                                  ? `${spool.name} (${formatGrams(spool.remainingGrams)})`
                                  : 'Boş slot'
                              }
                              className="h-6 w-6 rounded-full border-2 border-zinc-700"
                              style={{ backgroundColor: spool ? spool.colorHex : '#18181b' }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
