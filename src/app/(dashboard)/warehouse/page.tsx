'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Copy,
  Disc3,
  Download,
  Factory,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { buildReorderCsv, downloadCsv } from '@/lib/export/csv';
import { computeSpoolReorderPlan, formatReorderShoppingText } from '@/lib/warehouse/reorder';
import { computeWarehouseSummary } from '@/lib/warehouse/summary';
import { formatCurrency, formatGrams } from '@/lib/format';
import type {
  CreatePrintJobInput,
  PrintJobDTO,
  ProjectDTO,
  SpoolDTO,
  SupplyItemDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  ProgressBar,
} from '@/components/ui/primitives';

const StartPrintJobDialog = dynamic(
  () => import('@/components/jobs/start-print-job-dialog').then((m) => m.StartPrintJobDialog),
  { ssr: false },
);

type WarehouseTab = 'ALL' | 'FINISHED' | 'RAW';

export default function WarehouseHubPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [supplies, setSupplies] = useState<SupplyItemDTO[]>([]);
  const [jobs, setJobs] = useState<PrintJobDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<WarehouseTab>('ALL');
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [reorderProject, setReorderProject] = useState<ProjectDTO | null>(null);

  // Doğrudan satış modalı
  const [saleTarget, setSaleTarget] = useState<ProjectDTO | null>(null);
  const [saleQtyInput, setSaleQtyInput] = useState('1');
  const [saleUnitPrice, setSaleUnitPrice] = useState(0);
  const [saleNote, setSaleNote] = useState('');

  const parsedSaleQty = saleTarget
    ? Math.min(
        saleTarget.warehouseStockQty,
        Math.max(1, Number.parseInt(saleQtyInput, 10) || 1),
      )
    : 1;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const dash = await repo.getDashboardData();
      setSettings(dash.settings);
      setProjects(dash.projects);
      setSpools(dash.spools);
      setSupplies(dash.supplies);
      setJobs(dash.jobs);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const summary = useMemo(
    () => computeWarehouseSummary({ projects, spools, supplies }),
    [projects, spools, supplies],
  );

  const reorderPlan = useMemo(() => computeSpoolReorderPlan(spools, jobs), [spools, jobs]);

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

  const handleCopyReorderList = async () => {
    const text = formatReorderShoppingText(reorderPlan, cur);
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: 'Tedarik listesi kopyalandı',
        description: `${reorderPlan.totalSpoolsToOrder} makaralık sipariş özeti panoya alındı.`,
      });
    } catch {
      toast({
        title: 'Pano erişimi engellendi',
        description: 'Tedarik CSV indirme seçeneğini kullanabilirsiniz.',
        tone: 'error',
      });
    }
  };

  const query = search.trim().toLowerCase();

  const filteredProjects = useMemo(() => {
    const list = [...projects].sort((a, b) => {
      const aLow = a.warehouseStockQty <= a.minStockQty ? 0 : 1;
      const bLow = b.warehouseStockQty <= b.minStockQty ? 0 : 1;
      if (aLow !== bLow) return aLow - bLow;
      return a.name.localeCompare(b.name, 'tr');
    });
    if (!query) return list;
    return list.filter((p) =>
      `${p.name} ${p.sku ?? ''} ${p.qrToken}`.toLowerCase().includes(query),
    );
  }, [projects, query]);

  const filteredSpools = useMemo(() => {
    const list = spools
      .filter((s) => s.status !== 'ARCHIVED')
      .sort((a, b) => a.remainingGrams - b.remainingGrams);
    if (!query) return list;
    return list.filter((s) =>
      `${s.brand} ${s.name} ${s.material} ${s.colorName ?? ''} ${s.qrToken}`
        .toLowerCase()
        .includes(query),
    );
  }, [spools, query]);

  const cur = settings?.currency ?? 'TRY';

  const handleQuickPartDelta = async (project: ProjectDTO, deltaQty: number) => {
    setBusyKey(`part-${project.id}`);
    try {
      await repo.adjustProjectStock(project.id, {
        type: 'MANUAL_ADJUSTMENT',
        deltaQty,
        note: `Depo hızlı sayım (${deltaQty > 0 ? `+${deltaQty}` : deltaQty})`,
      });
      notifyChanged();
      toast({
        title: `${project.name} stoğu güncellendi`,
        description: `Yeni depo stoğu: ${project.warehouseStockQty + deltaQty} adet`,
      });
      await load();
    } catch (err) {
      toast({
        title: 'Stok güncellenemedi',
        description: err instanceof Error ? err.message : 'İşlem başarısız.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDirectSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleTarget) return;
    const qty = Math.min(
      saleTarget.warehouseStockQty,
      Math.max(1, Number.parseInt(saleQtyInput, 10) || 1),
    );
    setBusyKey(`sale-${saleTarget.id}`);
    try {
      await repo.adjustProjectStock(saleTarget.id, {
        type: 'DIRECT_SALE',
        deltaQty: -qty,
        unitPrice: saleUnitPrice,
        note: saleNote.trim() || 'Depo doğrudan perakende satış',
      });
      notifyChanged();
      toast({
        title: 'Doğrudan satış kaydedildi',
        description: `${saleTarget.name} (${qty} adet · ${formatCurrency(
          qty * saleUnitPrice,
          cur,
        )})`,
      });
      setSaleTarget(null);
      setSaleNote('');
      await load();
    } catch (err) {
      toast({
        title: 'Satış kaydedilemedi',
        description: err instanceof Error ? err.message : 'Yetersiz stok.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickSpoolDeduct = async (spool: SpoolDTO, grams: number) => {
    setBusyKey(`spool-${spool.id}`);
    try {
      const res = await repo.adjustSpool(spool.id, {
        mode: 'DELTA',
        deltaGrams: -grams,
        note: `Depo hızlı düşüm (-${grams}g)`,
      });
      notifyChanged();
      toast({
        title: `${spool.name} düşüldü`,
        description: `Kalan: ${formatGrams(res.spool.remainingGrams)}`,
      });
      await load();
    } catch (err) {
      toast({
        title: 'Makara düşülemedi',
        description: err instanceof Error ? err.message : 'İşlem başarısız.',
        tone: 'error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !settings) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-60 animate-pulse rounded-lg bg-zinc-900" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-28 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="amber">Aşama 2 · Depo</Badge>
          <h1 className="mt-1.5 flex items-center gap-2 text-2xl font-bold tracking-tight text-zinc-50">
            <Warehouse className="h-6 w-6 text-amber-400" />
            Depo Merkezi
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Mamul ürünler, hammadde filament makaraları ve donanım/BOM stoğu için tek operasyon
            ekranı.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/projects">
            <Button variant="secondary" size="sm">
              Parça Kataloğu
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link href="/spools">
            <Button variant="secondary" size="sm">
              Makara Yönetimi
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link href="/supplies">
            <Button variant="secondary" size="sm">
              Donanım / BOM
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Depo KPI Kartı */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Toplam Depo Varlığı (Maliyet)</span>
            <Wallet className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-50">
            {formatCurrency(summary.totalWarehouseAssetValue, cur)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Mamul: {formatCurrency(summary.finishedGoodsAssetValue, cur)} · Filament:{' '}
            {formatCurrency(summary.filamentAssetValue, cur)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Mamul Ürün Stoğu</span>
            <Box className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-400">
            {summary.finishedGoodsTotalUnits} adet
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Tahmini Satış Değeri: {formatCurrency(summary.finishedGoodsRetailValue, cur)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Hammadde Filament</span>
            <Disc3 className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-cyan-300">
            {formatGrams(summary.filamentTotalGrams)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {summary.activeSpoolCount} aktif makara · {summary.supplyItemCount} BOM kalemi
          </p>
        </Card>

        <Card
          className={`p-5 ${
            summary.totalAlertCount > 0 ? 'border-red-500/35 bg-red-500/5' : 'border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Kritik Stok Uyarıları</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                summary.totalAlertCount > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            />
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold ${
              summary.totalAlertCount > 0 ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {summary.totalAlertCount} uyarı
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {summary.lowFinishedProjects.length} kritik mamul · {summary.criticalSpools.length}{' '}
            kritik makara
          </p>
        </Card>
      </div>

      {/* Hammadde Tedarik / Sipariş Listesi (MRP + Kritik Stok) */}
      {reorderPlan.items.length > 0 ? (
        <Card
          data-testid="reorder-plan-card"
          className="border-amber-500/35 bg-amber-500/5 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <ShoppingCart className="h-4 w-4 text-amber-400" />
                Filament Tedarik & Sipariş Listesi ({reorderPlan.totalSpoolsToOrder} makara)
              </h2>
              <p className="mt-0.5 text-xs text-amber-200/75">
                Kritik stok ve aktif üretim MRP eksiğine göre önerilen alım bütçesi:{' '}
                <strong className="font-mono text-amber-300">
                  {formatCurrency(reorderPlan.estimatedTotalCost, cur)}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleCopyReorderList()}
              >
                <Copy className="h-3.5 w-3.5" />
                Listeyi Kopyala
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const csv = buildReorderCsv(reorderPlan, cur);
                  downloadCsv('layercost-tedarik-listesi.csv', csv);
                  toast({ title: 'Tedarik CSV indirildi' });
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Tedarik CSV
              </Button>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {reorderPlan.items.map((item) => (
              <div
                key={item.spoolId}
                className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-zinc-950/70 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate font-medium text-zinc-100">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-zinc-600"
                      style={{ backgroundColor: item.colorHex }}
                    />
                    {item.brand} {item.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Kalan: {formatGrams(item.remainingGrams)}
                    {item.activeMrpDeficitGrams > 0
                      ? ` · MRP eksiği: ${formatGrams(item.activeMrpDeficitGrams)}`
                      : ''}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <Badge tone={item.reason === 'MRP_SHORTAGE' ? 'red' : 'amber'}>
                    +{item.recommendedSpools} makara
                  </Badge>
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-300">
                    {formatCurrency(item.estimatedLineTotal, cur)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Sekme + Arama Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-lg border border-zinc-800 bg-zinc-900/80 p-1">
          {(
            [
              ['ALL', 'Tümü'],
              ['FINISHED', `Mamul Ürünler (${projects.length})`],
              ['RAW', `Hammadde & BOM (${summary.activeSpoolCount})`],
            ] as Array<[WarehouseTab, string]>
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTab(val)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === val ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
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
            placeholder="Parça, SKU, makara veya QR ara..."
            className="pl-9 text-xs"
          />
        </div>
      </div>

      {/* Mamul Ürün Deposu */}
      {tab === 'ALL' || tab === 'FINISHED' ? (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Box className="h-4 w-4 text-emerald-400" />
              Mamul Ürün Stoğu — Hızlı Sayım & Doğrudan Satış
            </h2>
            <Link href="/production" className="text-xs text-amber-400 hover:underline">
              Üretim Emri Aç
            </Link>
          </div>

          {filteredProjects.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">Eşleşen parça bulunamadı.</p>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {filteredProjects.map((project) => {
                const isLow = project.warehouseStockQty <= project.minStockQty;
                const busy = busyKey === `part-${project.id}`;
                return (
                  <div
                    key={project.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/projects/${project.id}`}
                          className="truncate text-sm font-semibold text-zinc-100 hover:text-amber-300"
                        >
                          {project.name}
                        </Link>
                        {isLow ? (
                          <Badge tone="red" className="text-[10px]">
                            Kritik (Min: {project.minStockQty})
                          </Badge>
                        ) : (
                          <Badge tone="emerald" className="text-[10px]">
                            Hazır
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                        {project.qrToken} · COGS: {formatCurrency(project.calculatedCogs, cur)}{' '}
                        · Satış: {formatCurrency(project.suggestedRetailPrice, cur)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label={`${project.name} stok azalt`}
                          disabled={busy || project.warehouseStockQty <= 0}
                          onClick={() => void handleQuickPartDelta(project, -1)}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <span
                          data-testid={`part-qty-${project.id}`}
                          className="min-w-[3.2rem] text-center font-mono text-sm font-bold text-zinc-100"
                        >
                          {project.warehouseStockQty} ad.
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label={`${project.name} stok artır`}
                          disabled={busy}
                          onClick={() => void handleQuickPartDelta(project, 1)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={project.warehouseStockQty <= 0}
                        onClick={() => {
                          setSaleTarget(project);
                          setSaleQtyInput('1');
                          setSaleUnitPrice(project.suggestedRetailPrice);
                          setSaleNote('');
                        }}
                      >
                        <ShoppingBag className="h-3.5 w-3.5 text-emerald-400" />
                        Satış
                      </Button>

                      {isLow ? (
                        <Button
                          size="sm"
                          variant="primary"
                          aria-label={`${project.name} için üretim emri aç`}
                          onClick={() => setReorderProject(project)}
                        >
                          <Factory className="h-3.5 w-3.5" />
                          Üret (+{Math.max(1, project.minStockQty - project.warehouseStockQty)})
                        </Button>
                      ) : null}

                      <Link href={`/p/${encodeURIComponent(project.qrToken)}`}>
                        <Button size="icon" variant="ghost" title="Parça QR Ekranı">
                          <QrCode className="h-4 w-4 text-amber-400" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : null}

      {/* Hammadde Filament & BOM */}
      {tab === 'ALL' || tab === 'RAW' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Disc3 className="h-4 w-4 text-cyan-400" />
                Hammadde Filament Makaraları — Hızlı Düşüm
              </h2>
              <Link href="/spools" className="text-xs text-amber-400 hover:underline">
                Yeni Makara Ekle
              </Link>
            </div>

            {filteredSpools.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                Eşleşen makara bulunamadı.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredSpools.map((spool) => {
                  const busy = busyKey === `spool-${spool.id}`;
                  return (
                    <div
                      key={spool.id}
                      className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-zinc-600"
                            style={{ backgroundColor: spool.colorHex }}
                          />
                          <div>
                            <Link
                              href={`/spools/${spool.id}`}
                              className="text-sm font-semibold text-zinc-100 hover:text-amber-300"
                            >
                              {spool.brand} {spool.name}
                            </Link>
                            <p className="text-[11px] text-zinc-500">
                              {spool.material} · {spool.qrToken}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Badge
                            tone={
                              spool.status === 'EMPTY'
                                ? 'red'
                                : spool.status === 'LOW'
                                  ? 'amber'
                                  : 'emerald'
                            }
                          >
                            <span data-testid={`spool-grams-${spool.id}`}>
                              {formatGrams(spool.remainingGrams)}
                            </span>
                          </Badge>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`${spool.name} 25g düş`}
                            disabled={busy || spool.remainingGrams <= 0}
                            onClick={() => void handleQuickSpoolDeduct(spool, 25)}
                          >
                            -25g
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`${spool.name} 50g düş`}
                            disabled={busy || spool.remainingGrams <= 0}
                            onClick={() => void handleQuickSpoolDeduct(spool, 50)}
                          >
                            -50g
                          </Button>
                          <Link href={`/s/${encodeURIComponent(spool.qrToken)}`}>
                            <Button size="icon" variant="ghost" title="Makara QR Ekranı">
                              <QrCode className="h-4 w-4 text-amber-400" />
                            </Button>
                          </Link>
                        </div>
                      </div>
                      <div className="mt-2.5">
                        <ProgressBar
                          value={spool.remainingGrams}
                          max={spool.initialWeightGrams}
                          color={
                            spool.status === 'EMPTY'
                              ? '#ef4444'
                              : spool.status === 'LOW'
                                ? '#f59e0b'
                                : spool.colorHex
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Package className="h-4 w-4 text-amber-400" />
                Donanım & Paketleme (BOM)
              </h2>
              <Link href="/supplies" className="text-xs text-amber-400 hover:underline">
                Yönet
              </Link>
            </div>
            {supplies.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">Kayıtlı BOM kalemi yok.</p>
            ) : (
              <ul className="divide-y divide-zinc-800/80 text-xs">
                {supplies.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-200">{item.name}</p>
                      <p className="text-[10px] text-zinc-500">{item.category}</p>
                    </div>
                    <span className="shrink-0 font-mono text-zinc-300">
                      {formatCurrency(item.unitCost, cur)}/{item.unitLabel}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      {/* Doğrudan Satış Modalı */}
      <Modal
        open={Boolean(saleTarget)}
        onClose={() => setSaleTarget(null)}
        title="Doğrudan Perakende Satış Kaydet"
        description="Atölye mamul stoğundan düşüm yapar ve stok defterine DIRECT_SALE hareketi işler."
      >
        {saleTarget ? (
          <form onSubmit={handleDirectSale} className="space-y-4">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
              <p className="font-semibold text-zinc-100">{saleTarget.name}</p>
              <p className="mt-0.5 text-zinc-400">
                Mevcut depo stoğu:{' '}
                <strong className="font-mono">{saleTarget.warehouseStockQty}</strong> adet
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="wh-sale-qty">Satılan Adet</Label>
                <Input
                  id="wh-sale-qty"
                  type="number"
                  min={1}
                  max={saleTarget.warehouseStockQty}
                  required
                  value={saleQtyInput}
                  onChange={(e) => setSaleQtyInput(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="wh-sale-price">Birim Satış Fiyatı ({cur})</Label>
                <Input
                  id="wh-sale-price"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={saleUnitPrice}
                  onChange={(e) => setSaleUnitPrice(Number.parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="wh-sale-note">Not (İsteğe Bağlı)</Label>
              <Input
                id="wh-sale-note"
                value={saleNote}
                onChange={(e) => setSaleNote(e.target.value)}
                placeholder="ör. Instagram DM siparişi"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
              <span className="text-emerald-200">Satış Toplamı</span>
              <span className="font-mono font-bold text-emerald-300">
                {formatCurrency(parsedSaleQty * saleUnitPrice, cur)}
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSaleTarget(null)}>
                Vazgeç
              </Button>
              <Button type="submit" disabled={busyKey === `sale-${saleTarget.id}`}>
                Satışı Onayla
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
      {/* Depo -> Üretim Kapalı Döngü İş Emri Modalı */}
      {reorderProject ? (
        <StartPrintJobDialog
          open={Boolean(reorderProject)}
          onClose={() => setReorderProject(null)}
          defaultTitle={`${reorderProject.name} (Stok Tamamlama)`}
          defaultQuantity={Math.max(
            1,
            reorderProject.minStockQty - reorderProject.warehouseStockQty,
          )}
          defaultStatus="QUEUED"
          projectId={reorderProject.id}
          printerId={reorderProject.printerId}
          printTimeSeconds={reorderProject.printTimeSeconds}
          unitCogs={reorderProject.calculatedCogs}
          unitSalePrice={reorderProject.suggestedRetailPrice}
          filaments={buildJobFilaments(reorderProject)}
          spools={spools}
          onSubmit={async (input) => {
            await repo.createJob(input);
            notifyChanged();
            toast({
              title: 'Stok tamamlama üretim emri açıldı',
              description: `${input.title} (${input.quantity} adet) Üretim Hattına eklendi.`,
            });
            await load();
          }}
        />
      ) : null}
    </div>
  );
}
