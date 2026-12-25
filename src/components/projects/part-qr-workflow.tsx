'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Factory,
  Package,
  Play,
  Plus,
  Send,
  ShoppingBag,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { computeAgreedUnitPrice } from '@/lib/services/production-partner-service';
import { formatCurrency, formatDateTime, type CurrencyCode } from '@/lib/format';
import type {
  AdjustProductStockInput,
  CreatePartnerDeliveryInput,
  CreatePrintJobInput,
  PartQrPayloadDTO,
  PrintJobDTO,
  SalesPartnerDTO,
  SpoolDTO,
  TransitionDeliveryInput,
  TransitionPrintJobInput,
} from '@/lib/repository/types';
import { Badge, Button, Card, Input, Label, Select } from '@/components/ui/primitives';

type StageTab = 'production' | 'distribution' | 'delivery';

const TX_LABELS: Record<string, string> = {
  PRINT_COMPLETED: 'Üretim Tamamlandı',
  PRINT_REVERT: 'Baskı Geri Alındı',
  MANUAL_ADJUSTMENT: 'Manuel Düzenleme',
  DIRECT_SALE: 'Doğrudan Satış',
  PARTNER_DELIVERY: 'Sevkiyat / Teslimat',
  PARTNER_RETURN: 'Bayiden İade',
};

export function PartQrWorkflow({
  payload,
  partners,
  spools,
  currency,
  onTransitionJob,
  onStartNewJob,
  onAdjustStock,
  onDeliverToPartner,
  onTransitionDelivery,
  onQuickPartnerSale,
}: {
  payload: PartQrPayloadDTO;
  partners: SalesPartnerDTO[];
  spools: SpoolDTO[];
  currency: CurrencyCode;
  onTransitionJob: (jobId: string, input: TransitionPrintJobInput) => Promise<void>;
  onStartNewJob: (input: CreatePrintJobInput) => Promise<void>;
  onAdjustStock: (input: AdjustProductStockInput) => Promise<void>;
  onDeliverToPartner: (partnerId: string, input: CreatePartnerDeliveryInput) => Promise<void>;
  onTransitionDelivery?: (deliveryId: string, input: TransitionDeliveryInput) => Promise<void>;
  onQuickPartnerSale?: (
    partnerId: string,
    projectId: string,
    agreedUnitPrice: number,
  ) => Promise<void>;
}) {
  const {
    project,
    activeJobs,
    partnerStockQty,
    partnerDistributions,
    activeDeliveries,
    recentTransactions,
  } = payload;
  const activeJob: PrintJobDTO | null = activeJobs[0] ?? null;

  const [stage, setStage] = useState<StageTab>(() => {
    if (activeJob) return 'production';
    if (activeDeliveries.length > 0) return 'delivery';
    return 'production';
  });

  const [busy, setBusy] = useState(false);
  const [failMode, setFailMode] = useState(false);
  const [failPct, setFailPct] = useState(40);
  const [newQty, setNewQty] = useState(1);
  const [newStatus, setNewStatus] = useState<'PRINTING' | 'QUEUED'>('PRINTING');
  const [directSalePrice, setDirectSalePrice] = useState(
    String(Math.round(project.suggestedRetailPrice)),
  );
  const [selectedPartnerId, setSelectedPartnerId] = useState(partners[0]?.id ?? '');
  const [deliveryQty, setDeliveryQty] = useState(1);
  const [deliveryStage, setDeliveryStage] = useState<'PREPARING' | 'IN_TRANSIT' | 'DELIVERED'>(
    'PREPARING',
  );
  const [deliveryTracking, setDeliveryTracking] = useState('');
  const [deliveryUnitPrice, setDeliveryUnitPrice] = useState(() => {
    const first = partners[0];
    return String(
      first
        ? computeAgreedUnitPrice(project.suggestedRetailPrice, first.defaultCommissionPct)
        : Math.round(project.suggestedRetailPrice),
    );
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const run = async (fn: () => Promise<void>, okText: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'ok', text: okText });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'İşlem başarısız.',
      });
    } finally {
      setBusy(false);
    }
  };

  const buildJobInput = (): CreatePrintJobInput => ({
    projectId: project.id,
    printerId: project.printerId,
    title: `${project.name} (${newQty} adet)`,
    status: newStatus,
    quantity: newQty,
    actualPrintTimeSeconds: project.printTimeSeconds * newQty,
    realizedCogs: Number((project.calculatedCogs * newQty).toFixed(2)),
    salePrice: Number((project.suggestedRetailPrice * newQty).toFixed(2)),
    notes: 'Parça QR ekranından başlatıldı.',
    filaments: project.filaments.map((f) => {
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
    }),
  });

  const inTransitQty = activeDeliveries.reduce(
    (sum, del) =>
      sum +
      del.items
        .filter((item) => item.projectId === project.id)
        .reduce((s, item) => s + item.quantity, 0),
    0,
  );

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <Link
          href="/production"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Üretim Hattı
        </Link>
        <span className="font-mono text-xs text-zinc-500">{project.qrToken}</span>
      </div>

      {/* Parça Özet Header */}
      <Card className="p-4">
        <div className="flex items-center gap-3.5">
          {project.thumbnailDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.thumbnailDataUrl}
              alt={project.name}
              className="h-14 w-14 shrink-0 rounded-xl border border-zinc-700 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-amber-400">
              <Package className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                {project.sku ?? 'SKU'}
              </span>
              <span className="text-[11px] text-zinc-400">
                COGS {formatCurrency(project.calculatedCogs, currency)}
              </span>
            </div>
            <h1 className="mt-0.5 truncate text-base font-bold text-zinc-50">{project.name}</h1>
          </div>
        </div>

        {/* 3 Aşama Özet Göstergesi */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/70 px-2 py-2">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
              1. Üretim
            </span>
            <span className="mt-0.5 block font-mono text-sm font-bold text-cyan-300">
              {activeJobs.length > 0 ? `${activeJobs.length} aktif` : 'Boşta'}
            </span>
          </div>
          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/70 px-2 py-2">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
              2. Dağıtım
            </span>
            <span
              className="mt-0.5 block font-mono text-sm font-bold text-emerald-400"
              data-testid="part-warehouse-stock"
            >
              {project.warehouseStockQty} adet
            </span>
            <span className="block text-[10px] text-zinc-500" data-testid="part-partner-stock">
              Bayi: {partnerStockQty}
            </span>
          </div>
          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/70 px-2 py-2">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
              3. Teslimat
            </span>
            <span className="mt-0.5 block font-mono text-sm font-bold text-amber-300">
              {inTransitQty > 0 ? `${inTransitQty} yolda` : '0 yolda'}
            </span>
          </div>
        </div>

        {feedback ? (
          <div
            className={
              feedback.type === 'ok'
                ? 'mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300'
                : 'mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300'
            }
          >
            {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
            {feedback.text}
          </div>
        ) : null}
      </Card>

      {/* Modern 3 Aşamalı Sekmeli Kontrol */}
      <div
        role="tablist"
        aria-label="Parça operasyon aşamaları"
        className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-[#111114] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={stage === 'production'}
          onClick={() => setStage('production')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            stage === 'production'
              ? 'bg-amber-500 text-zinc-950 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Factory className="h-3.5 w-3.5" />
          Üretim
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={stage === 'distribution'}
          onClick={() => setStage('distribution')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            stage === 'distribution'
              ? 'bg-amber-500 text-zinc-950 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Store className="h-3.5 w-3.5" />
          Dağıtım
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={stage === 'delivery'}
          onClick={() => setStage('delivery')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            stage === 'delivery'
              ? 'bg-amber-500 text-zinc-950 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Truck className="h-3.5 w-3.5" />
          Teslimat
          {activeDeliveries.length > 0 ? (
            <span className="rounded-full bg-zinc-950/30 px-1.5 text-[10px]">
              {activeDeliveries.length}
            </span>
          ) : null}
        </button>
      </div>

      {/* =================================================
          SEKME 1: ÜRETİM AŞAMASI
          ================================================= */}
      {stage === 'production' ? (
        activeJob ? (
          <Card
            className="border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 via-[#111114] to-[#111114] p-5"
            data-testid="active-job-card"
          >
            {/* Görsel Üretim Stepper */}
            <div className="mb-4 grid grid-cols-3 gap-1.5 text-center text-[10px] font-semibold">
              <div className="rounded-md bg-emerald-500/15 py-1 text-emerald-300">
                1. Sırada
              </div>
              <div
                className={`rounded-md py-1 ${
                  activeJob.status === 'PRINTING'
                    ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'bg-zinc-900 text-zinc-500'
                }`}
              >
                2. Baskıda
              </div>
              <div className="rounded-md bg-zinc-900 py-1 text-zinc-500">3. Tamamlandı</div>
            </div>

            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-50">{activeJob.title}</h2>
                <p className="text-xs text-zinc-400">
                  {activeJob.quantity} adet · Planlanan filament:{' '}
                  {activeJob.spoolUsages.reduce((s, u) => s + u.plannedGrams, 0)} g
                </p>
              </div>
              <Badge tone={activeJob.status === 'PRINTING' ? 'cyan' : 'amber'}>
                {activeJob.status === 'PRINTING' ? 'Baskıda' : 'Sırada'}
              </Badge>
            </div>

            <div className="mt-4 space-y-2.5">
              {activeJob.status === 'QUEUED' ? (
                <Button
                  className="h-12 w-full text-base"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => onTransitionJob(activeJob.id, { nextStatus: 'PRINTING' }),
                      'Baskı başlatıldı (Baskıda).',
                    )
                  }
                >
                  <Play className="h-5 w-5" />
                  Baskıyı Başlat
                </Button>
              ) : null}

              <Button
                variant="success"
                className="h-12 w-full text-base"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => onTransitionJob(activeJob.id, { nextStatus: 'COMPLETED' }),
                    `Baskı tamamlandı! +${activeJob.quantity} adet mamul stoğa eklendi ve filament düşüldü.`,
                  )
                }
              >
                <CheckCircle2 className="h-5 w-5" />
                Tamamlandı (+{activeJob.quantity} Stoğa Ekle)
              </Button>

              {!failMode ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="danger"
                    className="h-11"
                    disabled={busy}
                    onClick={() => setFailMode(true)}
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Hata Oldu
                  </Button>
                  <Button
                    variant="secondary"
                    className="h-11"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => onTransitionJob(activeJob.id, { nextStatus: 'CANCELLED' }),
                        'Baskı iptal edildi (stok düşülmedi).',
                      )
                    }
                  >
                    <XCircle className="h-4 w-4" />
                    İptal Et
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3">
                  <div className="flex justify-between text-xs">
                    <Label htmlFor="qr-fail-pct">Hata Anında Tamamlanma Oranı</Label>
                    <span className="font-mono font-bold text-red-300">%{failPct}</span>
                  </div>
                  <input
                    id="qr-fail-pct"
                    type="range"
                    min={1}
                    max={100}
                    value={failPct}
                    onChange={(e) => setFailPct(Number.parseInt(e.target.value, 10))}
                    className="w-full accent-red-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setFailMode(false)}>
                      Vazgeç
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await onTransitionJob(activeJob.id, {
                            nextStatus: 'FAILED',
                            failureCompletionPct: failPct,
                          });
                          setFailMode(false);
                        }, `Başarısız (%${failPct}) kaydedildi; kısmi filament düşüldü.`)
                      }
                    >
                      Hatayı Onayla
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        ) : (
          <Card className="p-5" data-testid="new-job-card">
            <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Play className="h-4 w-4 text-amber-400" />
              Yeni Üretim Emri Başlat
            </h2>
            <p className="mb-4 text-xs text-zinc-400">
              Şu an bu parça için çalışan baskı yok. Başlattıktan sonra aynı QR&apos;ı tekrar
              okutarak tamamlayabilirsiniz.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="qr-new-qty">Üretim Adedi</Label>
                <Input
                  id="qr-new-qty"
                  type="number"
                  min={1}
                  max={500}
                  value={newQty}
                  onChange={(e) =>
                    setNewQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                />
              </div>
              <div>
                <Label htmlFor="qr-new-status">Başlangıç Durumu</Label>
                <Select
                  id="qr-new-status"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as 'PRINTING' | 'QUEUED')}
                >
                  <option value="PRINTING">Şimdi Baskıda</option>
                  <option value="QUEUED">Sıraya Ekle</option>
                </Select>
              </div>
            </div>
            <Button
              className="mt-3 h-11 w-full"
              disabled={busy}
              onClick={() =>
                void run(
                  () => onStartNewJob(buildJobInput()),
                  `${newQty} adet için baskı kaydı açıldı.`,
                )
              }
            >
              <Plus className="h-4 w-4" />
              {newStatus === 'PRINTING' ? 'Baskıyı Başlat' : 'Sıraya Ekle'}
            </Button>
          </Card>
        )
      ) : null}

      {/* =================================================
          SEKME 2: DAĞITIM & MAMUL STOK AŞAMASI
          ================================================= */}
      {stage === 'distribution' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Package className="h-4 w-4 text-emerald-400" />
              Atölye Mamul Stoğu ({project.warehouseStockQty} adet)
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  void run(
                    () =>
                      onAdjustStock({
                        type: 'MANUAL_ADJUSTMENT',
                        deltaQty: 1,
                        note: 'QR +1 stok',
                      }),
                    '+1 adet atölye stoğuna eklendi.',
                  )
                }
              >
                +1 Adet
              </Button>
              <Button
                variant="secondary"
                disabled={busy || project.warehouseStockQty === 0}
                onClick={() =>
                  void run(
                    () =>
                      onAdjustStock({
                        type: 'MANUAL_ADJUSTMENT',
                        deltaQty: -1,
                        note: 'QR -1 stok',
                      }),
                    '-1 adet atölye stoğundan düşüldü.',
                  )
                }
              >
                -1 Adet
              </Button>
              <Button
                variant="success"
                disabled={busy || project.warehouseStockQty === 0}
                onClick={() =>
                  void run(
                    () =>
                      onAdjustStock({
                        type: 'DIRECT_SALE',
                        deltaQty: -1,
                        unitPrice:
                          Number.parseFloat(directSalePrice) || project.suggestedRetailPrice,
                        note: 'QR doğrudan satış',
                      }),
                    '1 adet doğrudan satış kaydedildi.',
                  )
                }
              >
                1 Satıldı
              </Button>
            </div>
            <div className="mt-2.5 flex items-center gap-2 text-xs text-zinc-400">
              <Label htmlFor="qr-direct-price" className="whitespace-nowrap">
                Perakende ({currency}):
              </Label>
              <Input
                id="qr-direct-price"
                className="h-8 text-xs"
                type="number"
                min={0}
                value={directSalePrice}
                onChange={(e) => setDirectSalePrice(e.target.value)}
              />
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Store className="h-4 w-4 text-cyan-400" />
                Satış Noktalarındaki Dağılım
              </h2>
              <Link href="/partners" className="text-xs text-amber-400 hover:underline">
                Tüm Bayiler
              </Link>
            </div>
            {partnerDistributions.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Bu parça henüz bir satış noktasının rafında bulunmuyor.
              </p>
            ) : (
              <div className="space-y-2">
                {partnerDistributions.map((dist) => (
                  <div
                    key={dist.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/partners/${dist.partnerId}`}
                        className="block truncate text-xs font-semibold text-zinc-100 hover:text-amber-300"
                      >
                        {dist.projectName}
                      </Link>
                      <p className="text-[11px] text-zinc-400">
                        Rafta: <strong className="text-cyan-300">{dist.quantity} ad.</strong> ·
                        Birim: {formatCurrency(dist.lastAgreedUnitPrice, currency)}
                      </p>
                    </div>
                    {onQuickPartnerSale && dist.quantity > 0 ? (
                      <Button
                        size="sm"
                        variant="success"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () =>
                              onQuickPartnerSale(
                                dist.partnerId,
                                project.id,
                                dist.lastAgreedUnitPrice,
                              ),
                            `${dist.projectName}: 1 adet satış bildirildi.`,
                          )
                        }
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />1 Satıldı
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {recentTransactions.length > 0 ? (
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold text-zinc-100">Son Stok Hareketleri</h2>
              <div className="space-y-2">
                {recentTransactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-200">
                        {TX_LABELS[tx.type] ?? tx.type}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500">
                        {formatDateTime(tx.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono font-bold ${
                        tx.deltaQty >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {tx.deltaQty > 0 ? '+' : ''}
                      {tx.deltaQty}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* =================================================
          SEKME 3: TESLİMAT & SEVKİYAT AŞAMASI
          ================================================= */}
      {stage === 'delivery' ? (
        <div className="space-y-4">
          {activeDeliveries.length > 0 ? (
            <Card
              className="border-amber-500/30 bg-amber-500/5 p-5"
              data-testid="active-deliveries-card"
            >
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-200">
                <Truck className="h-4 w-4 text-amber-400" />
                Bu Parçanın Aktif Sevkiyatları
              </h2>
              <div className="space-y-3">
                {activeDeliveries.map((del) => (
                  <div
                    key={del.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100">
                        {del.partnerName ?? 'Satış Noktası'}
                      </span>
                      <Badge tone={del.status === 'IN_TRANSIT' ? 'cyan' : 'amber'}>
                        {del.status === 'IN_TRANSIT' ? 'Yolda' : 'Hazırlanıyor'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      {del.items
                        .map((i) => `${i.projectNameSnapshot} × ${i.quantity} ad.`)
                        .join(', ')}
                      {del.trackingCode ? ` · Takip: ${del.trackingCode}` : ''}
                    </p>
                    {onTransitionDelivery ? (
                      <div className="mt-3 flex gap-2">
                        {del.status === 'PREPARING' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="flex-1"
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () =>
                                  onTransitionDelivery(del.id, { nextStatus: 'IN_TRANSIT' }),
                                'Sevkiyat yola çıktı olarak işaretlendi.',
                              )
                            }
                          >
                            <Send className="h-3.5 w-3.5" />
                            Yola Çıkar
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="success"
                          className="flex-1"
                          disabled={busy}
                          onClick={() =>
                            void run(
                              () => onTransitionDelivery(del.id, { nextStatus: 'DELIVERED' }),
                              'Teslim edildi! Ürünler bayi stoğuna geçti.',
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Teslim Edildi
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {partners.length > 0 ? (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Plus className="h-4 w-4 text-amber-400" />
                  Yeni Teslimat / Sevkiyat Oluştur
                </h2>
                <Link href="/deliveries" className="text-xs text-amber-400 hover:underline">
                  Tüm Sevkiyatlar
                </Link>
              </div>
              <div className="space-y-2.5">
                <Select
                  value={selectedPartnerId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedPartnerId(nextId);
                    const partner = partners.find((p) => p.id === nextId);
                    if (partner) {
                      setDeliveryUnitPrice(
                        String(
                          computeAgreedUnitPrice(
                            project.suggestedRetailPrice,
                            partner.defaultCommissionPct,
                          ),
                        ),
                      );
                    }
                  }}
                  aria-label="Satış noktası seçimi"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.type === 'CONSIGNMENT' ? 'Konsinye' : 'Toptan'})
                    </option>
                  ))}
                </Select>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="qr-del-stage">Sevkiyat Aşaması</Label>
                    <Select
                      id="qr-del-stage"
                      value={deliveryStage}
                      onChange={(e) =>
                        setDeliveryStage(
                          e.target.value as 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED',
                        )
                      }
                    >
                      <option value="PREPARING">1. Hazırlanıyor</option>
                      <option value="IN_TRANSIT">2. Yolda / Kargoda</option>
                      <option value="DELIVERED">3. Elden Hemen Teslim</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="qr-del-qty">Adet (Stok: {project.warehouseStockQty})</Label>
                    <Input
                      id="qr-del-qty"
                      type="number"
                      min={1}
                      max={Math.max(1, project.warehouseStockQty)}
                      value={deliveryQty}
                      onChange={(e) =>
                        setDeliveryQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="qr-del-price">Anlaşma Fiyatı ({currency})</Label>
                    <Input
                      id="qr-del-price"
                      type="number"
                      min={0}
                      step="0.01"
                      value={deliveryUnitPrice}
                      onChange={(e) => setDeliveryUnitPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="qr-del-track">Takip / Kurye</Label>
                    <Input
                      id="qr-del-track"
                      placeholder="İsteğe bağlı"
                      value={deliveryTracking}
                      onChange={(e) => setDeliveryTracking(e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  className="w-full"
                  disabled={
                    busy || !selectedPartnerId || project.warehouseStockQty < deliveryQty
                  }
                  onClick={() => {
                    const partner = partners.find((p) => p.id === selectedPartnerId);
                    if (!partner) return;
                    void run(
                      () =>
                        onDeliverToPartner(partner.id, {
                          status: deliveryStage,
                          trackingCode: deliveryTracking || null,
                          billingMode: partner.type,
                          items: [
                            {
                              projectId: project.id,
                              quantity: deliveryQty,
                              shelfPrice: project.suggestedRetailPrice,
                              commissionPct: partner.defaultCommissionPct,
                              agreedUnitPrice: Number.parseFloat(deliveryUnitPrice) || 0,
                            },
                          ],
                          notes: 'Parça QR ekranından oluşturuldu',
                        }),
                      `${partner.name} için ${deliveryQty} adet sevkiyat kaydedildi.`,
                    );
                  }}
                >
                  Sevkiyatı Kaydet
                </Button>
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
