'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Package,
  Play,
  Plus,
  Store,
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
  TransitionPrintJobInput,
} from '@/lib/repository/types';
import { Badge, Button, Card, Input, Label, Select } from '@/components/ui/primitives';

const TX_LABELS: Record<string, string> = {
  PRINT_COMPLETED: 'Üretim Tamamlandı',
  PRINT_REVERT: 'Baskı Geri Alındı',
  MANUAL_ADJUSTMENT: 'Manuel Düzenleme',
  DIRECT_SALE: 'Doğrudan Satış',
  PARTNER_DELIVERY: 'Bayiye Teslimat',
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
}: {
  payload: PartQrPayloadDTO;
  partners: SalesPartnerDTO[];
  spools: SpoolDTO[];
  currency: CurrencyCode;
  onTransitionJob: (jobId: string, input: TransitionPrintJobInput) => Promise<void>;
  onStartNewJob: (input: CreatePrintJobInput) => Promise<void>;
  onAdjustStock: (input: AdjustProductStockInput) => Promise<void>;
  onDeliverToPartner: (partnerId: string, input: CreatePartnerDeliveryInput) => Promise<void>;
}) {
  const { project, activeJobs, partnerStockQty, recentTransactions } = payload;
  const activeJob: PrintJobDTO | null = activeJobs[0] ?? null;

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

  const isLowStock = project.warehouseStockQty <= project.minStockQty;

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Projelere Dön
        </Link>
        <Badge tone={activeJob ? 'cyan' : isLowStock ? 'amber' : 'emerald'}>
          {activeJob
            ? activeJob.status === 'PRINTING'
              ? 'Şu An Baskıda'
              : 'Baskı Sırasında'
            : isLowStock
              ? 'Düşük Mamul Stok'
              : 'Hazır'}
        </Badge>
      </div>

      {/* Parça Özet Kartı */}
      <Card className="p-5">
        <div className="flex items-center gap-4">
          {project.thumbnailDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.thumbnailDataUrl}
              alt={project.name}
              className="h-16 w-16 shrink-0 rounded-xl border border-zinc-700 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-amber-400">
              <Package className="h-7 w-7" />
            </div>
          )}
          <div className="min-w-0">
            <p className="font-mono text-xs text-zinc-400">
              {project.sku ?? 'SKU'} · {project.qrToken}
            </p>
            <h1 className="truncate text-lg font-bold text-zinc-50">{project.name}</h1>
            <p className="text-xs text-zinc-400">
              COGS: {formatCurrency(project.calculatedCogs, currency)} · Önerilen:{' '}
              <span className="font-semibold text-amber-300">
                {formatCurrency(project.suggestedRetailPrice, currency)}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
            <span className="block text-[11px] text-zinc-400">Atölye Mamul Stoğu</span>
            <span
              className="mt-1 block font-mono text-2xl font-extrabold text-zinc-50"
              data-testid="part-warehouse-stock"
            >
              {project.warehouseStockQty} adet
            </span>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
            <span className="block text-[11px] text-zinc-400">Bayilerdeki Konsinye Stok</span>
            <span
              className="mt-1 block font-mono text-2xl font-extrabold text-cyan-300"
              data-testid="part-partner-stock"
            >
              {partnerStockQty} adet
            </span>
          </div>
        </div>

        {feedback ? (
          <div
            className={
              feedback.type === 'ok'
                ? 'mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300'
                : 'mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300'
            }
          >
            {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : null}
            {feedback.text}
          </div>
        ) : null}
      </Card>

      {/* Durum 1: Aktif Baskı Varsa Doğrudan İlerlet */}
      {activeJob ? (
        <Card
          className="border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 via-[#111114] to-[#111114] p-5"
          data-testid="active-job-card"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Aktif Üretim İş Emri
              </p>
              <h2 className="mt-1 text-base font-bold text-zinc-50">{activeJob.title}</h2>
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
        /* Durum 2: Aktif Baskı Yoksa Yeni Baskı Başlat */
        <Card className="p-5" data-testid="new-job-card">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Play className="h-4 w-4 text-amber-400" />
            Yeni Baskı Başlat
          </h2>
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
                `${newQty} adet için baskı kaydı açıldı. Bitince bu QR’ı tekrar okutun.`,
              )
            }
          >
            <Plus className="h-4 w-4" />
            {newStatus === 'PRINTING' ? 'Baskıyı Başlat' : 'Sıraya Ekle'}
          </Button>
        </Card>
      )}

      {/* Hızlı Mamul Stok & Doğrudan Satış */}
      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Package className="h-4 w-4 text-emerald-400" />
          Mamul Stok Hızlı İşlemler
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run(
                () =>
                  onAdjustStock({ type: 'MANUAL_ADJUSTMENT', deltaQty: 1, note: 'QR +1 stok' }),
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
            Perakende Satış ({currency}):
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

      {/* Bayiye Hızlı Teslimat */}
      {partners.length > 0 ? (
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Store className="h-4 w-4 text-amber-400" />
            Satış Noktasına Hızlı Teslim Et
          </h2>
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
                <Label htmlFor="qr-del-qty">Teslim Adedi</Label>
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
              <div>
                <Label htmlFor="qr-del-price">Birim Fiyat ({currency})</Label>
                <Input
                  id="qr-del-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={deliveryUnitPrice}
                  onChange={(e) => setDeliveryUnitPrice(e.target.value)}
                />
              </div>
            </div>
            <Button
              variant="secondary"
              className="w-full"
              disabled={busy || !selectedPartnerId || project.warehouseStockQty < deliveryQty}
              onClick={() => {
                const partner = partners.find((p) => p.id === selectedPartnerId);
                if (!partner) return;
                void run(
                  () =>
                    onDeliverToPartner(partner.id, {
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
                      notes: 'Parça QR ekranından hızlı teslimat',
                    }),
                  `${partner.name} noktasına ${deliveryQty} adet teslim edildi.`,
                );
              }}
            >
              Teslimatı Kaydet
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Son Mamul Stok Hareketleri */}
      {recentTransactions.length > 0 ? (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-zinc-100">
            Son Mamul Stok Hareketleri
          </h2>
          <div className="space-y-2">
            {recentTransactions.slice(0, 5).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-zinc-200">{TX_LABELS[tx.type] ?? tx.type}</p>
                  <p className="truncate text-[11px] text-zinc-500">
                    {formatDateTime(tx.createdAt)}
                    {tx.note ? ` · ${tx.note}` : ''}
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
  );
}
