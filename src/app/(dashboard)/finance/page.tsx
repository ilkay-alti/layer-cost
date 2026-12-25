'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  Package,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { computeFinancialPnl, type PnlRange } from '@/lib/finance/pnl';
import { buildPnlCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency } from '@/lib/format';
import type { FinanceDatasetDTO } from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card } from '@/components/ui/primitives';

const FinanceCharts = dynamic(
  () => import('@/components/charts/finance-charts').then((m) => m.FinanceCharts),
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

const RANGE_OPTIONS: Array<{ value: PnlRange; label: string }> = [
  { value: '7d', label: 'Son 7 Gün' },
  { value: '30d', label: 'Son 30 Gün' },
  { value: '90d', label: 'Son 90 Gün' },
  { value: 'all', label: 'Tüm Zamanlar' },
];

export default function FinancePage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger } = useWorkspace();
  const [data, setData] = useState<FinanceDatasetDTO | null>(null);
  const [range, setRange] = useState<PnlRange>('30d');

  const load = useCallback(async () => {
    const res = await repo.getFinanceData();
    setData(res);
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const pnl = useMemo(() => {
    if (!data) return null;
    return computeFinancialPnl({
      range,
      jobs: data.jobs,
      projects: data.projects,
      partners: data.partners,
      deliveries: data.deliveries,
      partnerSales: data.partnerSales,
      partnerPayments: data.partnerPayments,
      spools: data.spools,
    });
  }, [data, range]);

  if (!data || !pnl) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-zinc-900" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-28 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      </div>
    );
  }

  const currency = data.settings.currency;

  const handleExportCsv = () => {
    const csv = buildPnlCsv(pnl, currency);
    downloadCsv(`layercost-finans-pnl-${range}.csv`, csv);
    toast({
      title: 'Finans P&L raporu indirildi',
      description: `Excel uyumlu CSV (${range}) oluşturuldu.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Finansal Kâr-Zarar & Nakit Akışı
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Doğrudan baskı gelirleri, bayi hakedişleri, COGS ve başarısız baskı fire
            zararlarının net bilançosu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-900/80 p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  range === opt.value
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            P&L CSV İndir
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Toplam Gelir</span>
            <TrendingUp className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-50">
            {formatCurrency(pnl.totalRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Baskı: {formatCurrency(pnl.directPrintRevenue, currency)} · Bayi:{' '}
            {formatCurrency(pnl.partnerRevenue, currency)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>COGS + Fire Zararı</span>
            <AlertTriangle
              className={`h-4 w-4 ${pnl.failureWasteLoss > 0 ? 'text-red-400' : 'text-zinc-500'}`}
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-100">
            {formatCurrency(pnl.productionCogs + pnl.failureWasteLoss, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            COGS: {formatCurrency(pnl.productionCogs, currency)} · Fire:{' '}
            <span className={pnl.failureWasteLoss > 0 ? 'text-red-400' : ''}>
              {formatCurrency(pnl.failureWasteLoss, currency)} (%{pnl.failureRatePct})
            </span>
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Net Kâr</span>
            <Badge tone={pnl.netProfit >= 0 ? 'emerald' : 'red'}>
              %{pnl.netMarginPct} marj
            </Badge>
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold ${
              pnl.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatCurrency(pnl.netProfit, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {pnl.completedJobCount} tamamlanan · {pnl.failedJobCount} hatalı baskı
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Tahsilat & Açık Alacak</span>
            <Wallet className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-400">
            {formatCurrency(pnl.totalCollectedCash, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Bekleyen Alacak:{' '}
            <span className="font-mono text-amber-300">
              {formatCurrency(pnl.totalPendingReceivable, currency)}
            </span>
          </p>
        </Card>
      </div>

      <FinanceCharts pnl={pnl} currency={currency} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Package className="h-4 w-4 text-amber-400" />
              En Kârlı Parçalar
            </h2>
            <span className="text-xs text-zinc-500">
              Filament Varlığı: {formatCurrency(pnl.inventoryAssetValue, currency)}
            </span>
          </div>
          {pnl.topProjects.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              Seçili dönemde parça bazlı satış verisi bulunmuyor.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 text-zinc-500">
                  <tr>
                    <th className="pb-2 font-medium">Parça</th>
                    <th className="pb-2 text-right font-medium">Adet</th>
                    <th className="pb-2 text-right font-medium">Gelir</th>
                    <th className="pb-2 text-right font-medium">Net Kâr</th>
                    <th className="pb-2 text-right font-medium">Marj</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {pnl.topProjects.map((row) => (
                    <tr key={row.projectId} className="hover:bg-zinc-800/30">
                      <td className="py-2.5 pr-2">
                        <Link
                          href={`/projects/${row.projectId}`}
                          className="inline-flex items-center gap-1 font-medium text-zinc-200 hover:text-amber-300"
                        >
                          {row.projectName}
                          <ArrowUpRight className="h-3 w-3 opacity-60" />
                        </Link>
                      </td>
                      <td className="py-2.5 text-right font-mono text-zinc-300">
                        {row.unitsSold}
                      </td>
                      <td className="py-2.5 text-right font-mono text-zinc-300">
                        {formatCurrency(row.revenue, currency)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono font-semibold ${
                          row.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {formatCurrency(row.netProfit, currency)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-zinc-400">
                        %{row.marginPct}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Store className="h-4 w-4 text-cyan-400" />
              Satış Noktası (Bayi) Performansı
            </h2>
            <Link href="/partners" className="text-xs text-amber-400 hover:underline">
              Tüm Bayiler
            </Link>
          </div>
          {pnl.topPartners.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              Henüz satış noktası kaydı yok.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 text-zinc-500">
                  <tr>
                    <th className="pb-2 font-medium">Satış Noktası</th>
                    <th className="pb-2 text-right font-medium">Dönem Cirosu</th>
                    <th className="pb-2 text-right font-medium">Tahsilat</th>
                    <th className="pb-2 text-right font-medium">Açık Alacak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {pnl.topPartners.map((row) => (
                    <tr key={row.partnerId} className="hover:bg-zinc-800/30">
                      <td className="py-2.5 pr-2">
                        <Link
                          href={`/partners/${row.partnerId}`}
                          className="inline-flex items-center gap-1 font-medium text-zinc-200 hover:text-amber-300"
                        >
                          {row.partnerName}
                          <ArrowUpRight className="h-3 w-3 opacity-60" />
                        </Link>
                      </td>
                      <td className="py-2.5 text-right font-mono text-zinc-200">
                        {formatCurrency(row.revenue, currency)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-emerald-400">
                        {formatCurrency(row.collected, currency)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-amber-300">
                        {formatCurrency(row.pending, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
