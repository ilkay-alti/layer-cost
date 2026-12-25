'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Banknote,
  Download,
  PackageCheck,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { buildPartnerDeliveriesCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency, formatDateTime, type CurrencyCode } from '@/lib/format';
import { computeAgreedUnitPrice } from '@/lib/services/production-partner-service';
import type {
  CreatePartnerDeliveryInput,
  PartnerDetailDTO,
  PartnerProductStockDTO,
  PartnerType,
  PaymentMethod,
  ProjectDTO,
  RecordPartnerPaymentInput,
  RecordPartnerSaleInput,
  ReturnPartnerStockInput,
} from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from '@/components/ui/primitives';

const PARTNER_TYPE_LABELS: Record<PartnerType, string> = {
  CONSIGNMENT: 'Konsinye (Satış Sonrası)',
  WHOLESALE: 'Peşin / Toptan',
  ONLINE: 'Pazaryeri / Online',
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: 'Havale / EFT',
  CASH: 'Nakit',
  POS_CARD: 'POS / Kart',
  OTHER: 'Diğer',
};

interface DeliveryDraftRow {
  projectId: string;
  quantity: number;
  shelfPrice: number;
  commissionPct: number;
  agreedUnitPrice: number;
}

export function PartnerDetailView({
  detail,
  projects,
  currency,
  onDeliver,
  onRecordSale,
  onReturnStock,
  onRecordPayment,
}: {
  detail: PartnerDetailDTO;
  projects: ProjectDTO[];
  currency: CurrencyCode;
  onDeliver: (input: CreatePartnerDeliveryInput) => Promise<void>;
  onRecordSale: (input: RecordPartnerSaleInput) => Promise<void>;
  onReturnStock: (input: ReturnPartnerStockInput) => Promise<void>;
  onRecordPayment: (input: RecordPartnerPaymentInput) => Promise<void>;
}) {
  const { toast } = useToast();
  const { partner, stocks, deliveries, sales, payments } = detail;
  const { summary } = partner;

  const [tab, setTab] = useState<'deliveries' | 'sales' | 'payments'>('deliveries');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Yeni Teslimat Modalı
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [billingMode, setBillingMode] = useState<PartnerType>(partner.type);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliveryRows, setDeliveryRows] = useState<DeliveryDraftRow[]>(() => {
    const first = projects[0];
    if (!first) return [];
    const shelf = Math.round(first.suggestedRetailPrice);
    return [
      {
        projectId: first.id,
        quantity: 1,
        shelfPrice: shelf,
        commissionPct: partner.defaultCommissionPct,
        agreedUnitPrice: computeAgreedUnitPrice(shelf, partner.defaultCommissionPct),
      },
    ];
  });

  // Satış Bildir Modalı
  const [saleTarget, setSaleTarget] = useState<PartnerProductStockDTO | null>(null);
  const [saleQty, setSaleQty] = useState(1);
  const [salePrice, setSalePrice] = useState('0');
  const [saleNote, setSaleNote] = useState('');

  // İade Al Modalı
  const [returnTarget, setReturnTarget] = useState<PartnerProductStockDTO | null>(null);
  const [returnQty, setReturnQty] = useState(1);
  const [returnNote, setReturnNote] = useState('');

  // Ödeme Tahsil Et Modalı
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(
    summary.pendingReceivable > 0 ? String(summary.pendingReceivable) : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [paymentNote, setPaymentNote] = useState('');

  const deliveryTotal = deliveryRows.reduce(
    (sum, row) => sum + row.quantity * row.agreedUnitPrice,
    0,
  );

  const openSaleModal = (stock: PartnerProductStockDTO) => {
    setError(null);
    setSaleTarget(stock);
    setSaleQty(1);
    setSalePrice(String(stock.lastAgreedUnitPrice));
    setSaleNote('');
  };

  const openReturnModal = (stock: PartnerProductStockDTO) => {
    setError(null);
    setReturnTarget(stock);
    setReturnQty(1);
    setReturnNote('');
  };

  const openPaymentModal = () => {
    setError(null);
    setPaymentAmount(summary.pendingReceivable > 0 ? String(summary.pendingReceivable) : '');
    setPaymentNote('');
    setPaymentOpen(true);
  };

  const handleDeliverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deliveryRows.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      await onDeliver({
        billingMode,
        items: deliveryRows.map((row) => ({
          projectId: row.projectId,
          quantity: row.quantity,
          shelfPrice: row.shelfPrice > 0 ? row.shelfPrice : null,
          commissionPct: row.commissionPct,
          agreedUnitPrice: row.agreedUnitPrice,
        })),
        notes: deliveryNotes || null,
      });
      setDeliveryOpen(false);
      setDeliveryNotes('');
      toast({
        title: 'Teslimat kaydedildi',
        description: `${partner.name} için sevkiyat işlendi ve atölye stoğundan düşüldü.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Teslimat kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleTarget) return;
    setBusy(true);
    setError(null);
    try {
      await onRecordSale({
        projectId: saleTarget.projectId,
        quantity: saleQty,
        agreedUnitPrice: Number.parseFloat(salePrice) || 0,
        note: saleNote || null,
      });
      setSaleTarget(null);
      toast({
        title: 'Satış bildirimi kaydedildi',
        description: `${saleQty} adet satıldı; alacak bakiyesi güncellendi.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satış kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setBusy(true);
    setError(null);
    try {
      await onReturnStock({
        projectId: returnTarget.projectId,
        quantity: returnQty,
        note: returnNote || null,
      });
      setReturnTarget(null);
      toast({
        title: 'İade alındı',
        description: `${returnQty} adet atölye mamul stoğuna geri eklendi.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İade kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number.parseFloat(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Geçerli bir ödeme tutarı girin.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onRecordPayment({
        amount,
        method: paymentMethod,
        note: paymentNote || null,
      });
      setPaymentOpen(false);
      toast({
        title: 'Tahsilat kaydedildi',
        description: `${formatCurrency(amount, currency)} ödeme işlendi.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ödeme kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/partners"
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Satış Noktalarına Dön
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-50">{partner.name}</h1>
            <Badge tone={partner.type === 'CONSIGNMENT' ? 'cyan' : 'amber'}>
              {PARTNER_TYPE_LABELS[partner.type]}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            {[partner.contactName, partner.phone, partner.location]
              .filter(Boolean)
              .join(' · ') || 'İletişim bilgisi eklenmemiş'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={deliveries.length === 0}
            onClick={() => {
              const csv = buildPartnerDeliveriesCsv(partner.name, deliveries, currency);
              downloadCsv(`layercost-teslimat-${partner.id}.csv`, csv);
              toast({ title: 'Teslimat CSV indirildi' });
            }}
          >
            <Download className="h-4 w-4" />
            CSV İndir
          </Button>
          <Button variant="secondary" size="sm" onClick={openPaymentModal}>
            <Banknote className="h-4 w-4" />
            Ödeme Tahsil Et
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setError(null);
              setDeliveryOpen(true);
            }}
          >
            <Truck className="h-4 w-4" />
            Yeni Teslimat Yap
          </Button>
        </div>
      </div>

      {/* Cari & Stok KPI'ları */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <span className="text-xs text-zinc-400">Bayideki Güncel Stok</span>
          <p
            className="mt-1.5 font-mono text-2xl font-bold text-cyan-300"
            data-testid="partner-stock-qty"
          >
            {summary.currentStockQty} adet
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Konsinye değer: {formatCurrency(summary.consignmentStockValue, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <span className="text-xs text-zinc-400">Toplam Hakediş (Satılan)</span>
          <p
            className="mt-1.5 font-mono text-2xl font-bold text-zinc-50"
            data-testid="partner-total-receivable"
          >
            {formatCurrency(summary.totalReceivable, currency)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Teslim: {summary.deliveredTotalQty} · Satılan: {summary.soldTotalQty} adet
          </p>
        </Card>
        <Card className="p-5">
          <span className="text-xs text-zinc-400">Tahsil Edilen</span>
          <p
            className="mt-1.5 font-mono text-2xl font-bold text-emerald-400"
            data-testid="partner-total-collected"
          >
            {formatCurrency(summary.totalCollected, currency)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Tahmini net kâr: {formatCurrency(summary.estimatedProfit, currency)}
          </p>
        </Card>
        <Card className="border-amber-500/30 bg-amber-500/5 p-5">
          <span className="text-xs font-medium text-amber-300">Bekleyen Alacak</span>
          <p
            className="mt-1.5 font-mono text-2xl font-extrabold text-amber-300"
            data-testid="partner-pending-receivable"
          >
            {formatCurrency(summary.pendingReceivable, currency)}
          </p>
          <p className="mt-1 text-[11px] text-amber-200/70">
            Satış sonrası tahsil edilecek bakiye
          </p>
        </Card>
      </div>

      {/* Bayideki Parça Stokları */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Bayideki Parça Stokları</h2>
            <p className="text-xs text-zinc-400">
              Satış yapıldıkça &quot;Satış Bildir&quot; ile alacak oluşturun, satılmayanları
              atölyeye iade alın.
            </p>
          </div>
        </div>

        {stocks.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Bu satış noktasına henüz ürün teslimatı yapılmamış.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                <tr>
                  <th className="py-2 pr-4">Parça</th>
                  <th className="py-2 pr-4">Teslim</th>
                  <th className="py-2 pr-4">Satılan</th>
                  <th className="py-2 pr-4">İade</th>
                  <th className="py-2 pr-4">Bayide Kalan</th>
                  <th className="py-2 pr-4">Birim Fiyat</th>
                  <th className="py-2 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {stocks.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3 pr-4 font-medium text-zinc-100">{st.projectName}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-300">
                      {st.deliveredTotalQty}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-emerald-400">
                      {st.soldTotalQty}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-400">
                      {st.returnedTotalQty}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={st.quantity > 0 ? 'cyan' : 'default'}>
                        {st.quantity} adet
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-amber-300">
                      {formatCurrency(st.lastAgreedUnitPrice, currency)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="success"
                          disabled={st.quantity <= 0}
                          onClick={() => openSaleModal(st)}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Satış Bildir
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={st.quantity <= 0}
                          onClick={() => openReturnModal(st)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          İade Al
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Hareket Geçmişi Sekmeleri */}
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
          <Button
            size="sm"
            variant={tab === 'deliveries' ? 'primary' : 'ghost'}
            onClick={() => setTab('deliveries')}
          >
            Teslimatlar ({deliveries.length})
          </Button>
          <Button
            size="sm"
            variant={tab === 'sales' ? 'primary' : 'ghost'}
            onClick={() => setTab('sales')}
          >
            Satış Bildirimleri ({sales.length})
          </Button>
          <Button
            size="sm"
            variant={tab === 'payments' ? 'primary' : 'ghost'}
            onClick={() => setTab('payments')}
          >
            Tahsilatlar ({payments.length})
          </Button>
        </div>

        {tab === 'deliveries' ? (
          deliveries.length === 0 ? (
            <p className="text-sm text-zinc-500">Teslimat kaydı yok.</p>
          ) : (
            <div className="space-y-3">
              {deliveries.map((del) => (
                <div
                  key={del.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PackageCheck className="h-4 w-4 text-amber-400" />
                      <span className="text-xs font-medium text-zinc-300">
                        {formatDateTime(del.deliveryDate)}
                      </span>
                      <Badge
                        tone={
                          del.status === 'DELIVERED'
                            ? 'emerald'
                            : del.status === 'IN_TRANSIT'
                              ? 'cyan'
                              : del.status === 'CANCELLED'
                                ? 'red'
                                : 'amber'
                        }
                      >
                        {del.status === 'DELIVERED'
                          ? 'Teslim Edildi'
                          : del.status === 'IN_TRANSIT'
                            ? 'Yolda'
                            : del.status === 'CANCELLED'
                              ? 'İptal'
                              : 'Hazırlanıyor'}
                      </Badge>
                      <Badge tone={del.billingMode === 'CONSIGNMENT' ? 'cyan' : 'amber'}>
                        {PARTNER_TYPE_LABELS[del.billingMode]}
                      </Badge>
                    </div>
                    <span className="font-mono text-sm font-bold text-amber-300">
                      {formatCurrency(del.totalAgreedAmount, currency)}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1 text-xs">
                    {del.items.map((item) => (
                      <div key={item.id} className="flex justify-between text-zinc-300">
                        <span>
                          {item.projectNameSnapshot} × <strong>{item.quantity} adet</strong>
                          {item.shelfPrice
                            ? ` (Raf: ${formatCurrency(item.shelfPrice, currency)}, %${item.commissionPct} pay)`
                            : ''}
                        </span>
                        <span className="font-mono">
                          {formatCurrency(item.agreedUnitPrice, currency)} / ad.
                        </span>
                      </div>
                    ))}
                  </div>
                  {del.notes ? (
                    <p className="mt-2 text-[11px] text-zinc-500">Not: {del.notes}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )
        ) : null}

        {tab === 'sales' ? (
          sales.length === 0 ? (
            <p className="text-sm text-zinc-500">Satış bildirimi yok.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="py-2 pr-3">Tarih</th>
                    <th className="py-2 pr-3">Parça</th>
                    <th className="py-2 pr-3">Adet</th>
                    <th className="py-2 pr-3">Birim</th>
                    <th className="py-2 pr-3">Hakediş</th>
                    <th className="py-2">Tahmini Kâr</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {sales.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 text-zinc-400">{formatDateTime(s.soldAt)}</td>
                      <td className="py-2.5 pr-3 font-medium text-zinc-100">
                        {s.projectNameSnapshot}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{s.quantity}</td>
                      <td className="py-2.5 pr-3 font-mono">
                        {formatCurrency(s.agreedUnitPrice, currency)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-amber-300">
                        {formatCurrency(s.totalReceivable, currency)}
                      </td>
                      <td className="py-2.5 font-mono font-semibold text-emerald-400">
                        {formatCurrency(s.estimatedProfit, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : null}

        {tab === 'payments' ? (
          payments.length === 0 ? (
            <p className="text-sm text-zinc-500">Henüz ödeme tahsilatı kaydedilmedi.</p>
          ) : (
            <div className="space-y-2">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/60 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-zinc-100">
                      {PAYMENT_METHOD_LABELS[p.method]} · {formatDateTime(p.paidAt)}
                    </p>
                    {p.note ? <p className="text-zinc-500">{p.note}</p> : null}
                  </div>
                  <span className="font-mono text-sm font-bold text-emerald-400">
                    +{formatCurrency(p.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )
        ) : null}
      </Card>

      {/* Yeni Teslimat Modalı */}
      <Modal
        open={deliveryOpen}
        onClose={() => setDeliveryOpen(false)}
        title={`Yeni Teslimat — ${partner.name}`}
        description="Seçtiğiniz parçalar atölye mamul stoğunuzdan düşülerek bu satış noktasına aktarılır."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleDeliverySubmit} className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="del-mode">Teslimat Ödeme Modeli</Label>
              <Select
                id="del-mode"
                value={billingMode}
                onChange={(e) => setBillingMode(e.target.value as PartnerType)}
              >
                <option value="CONSIGNMENT">Konsinye (Satış Sonrası Ödeme)</option>
                <option value="WHOLESALE">Peşin / Toptan (Teslimatta Alacak)</option>
                <option value="ONLINE">Pazaryeri / Online</option>
              </Select>
            </div>
            <div className="flex items-end justify-end">
              <Button
                size="sm"
                variant="secondary"
                disabled={projects.length === 0}
                onClick={() => {
                  const p = projects[0];
                  if (!p) return;
                  const shelf = Math.round(p.suggestedRetailPrice);
                  setDeliveryRows((prev) => [
                    ...prev,
                    {
                      projectId: p.id,
                      quantity: 1,
                      shelfPrice: shelf,
                      commissionPct: partner.defaultCommissionPct,
                      agreedUnitPrice: computeAgreedUnitPrice(
                        shelf,
                        partner.defaultCommissionPct,
                      ),
                    },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Parça Satırı Ekle
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {deliveryRows.map((row, idx) => (
              <div
                key={`${row.projectId}-${idx}`}
                className="grid gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="space-y-1 sm:col-span-4">
                  <Label>Parça (Atölye Stoğu)</Label>
                  <Select
                    value={row.projectId}
                    onChange={(e) => {
                      const nextProj = projects.find((p) => p.id === e.target.value);
                      const shelf = nextProj ? Math.round(nextProj.suggestedRetailPrice) : 0;
                      setDeliveryRows((prev) =>
                        prev.map((r, rIdx) =>
                          rIdx === idx
                            ? {
                                ...r,
                                projectId: e.target.value,
                                shelfPrice: shelf,
                                agreedUnitPrice: computeAgreedUnitPrice(shelf, r.commissionPct),
                              }
                            : r,
                        ),
                      );
                    }}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.warehouseStockQty} ad.)
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Adet</Label>
                  <Input
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(e) =>
                      setDeliveryRows((prev) =>
                        prev.map((r, rIdx) =>
                          rIdx === idx
                            ? {
                                ...r,
                                quantity: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                              }
                            : r,
                        ),
                      )
                    }
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Raf Fiyatı</Label>
                  <Input
                    type="number"
                    min={0}
                    value={row.shelfPrice}
                    onChange={(e) => {
                      const shelf = Math.max(0, Number.parseFloat(e.target.value) || 0);
                      setDeliveryRows((prev) =>
                        prev.map((r, rIdx) =>
                          rIdx === idx
                            ? {
                                ...r,
                                shelfPrice: shelf,
                                agreedUnitPrice: computeAgreedUnitPrice(shelf, r.commissionPct),
                              }
                            : r,
                        ),
                      );
                    }}
                  />
                </div>
                <div className="space-y-1 sm:col-span-1">
                  <Label>Pay%</Label>
                  <Input
                    type="number"
                    min={0}
                    max={90}
                    value={row.commissionPct}
                    onChange={(e) => {
                      const comm = Math.min(
                        90,
                        Math.max(0, Number.parseFloat(e.target.value) || 0),
                      );
                      setDeliveryRows((prev) =>
                        prev.map((r, rIdx) =>
                          rIdx === idx
                            ? {
                                ...r,
                                commissionPct: comm,
                                agreedUnitPrice: computeAgreedUnitPrice(r.shelfPrice, comm),
                              }
                            : r,
                        ),
                      );
                    }}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Anlaşma ({currency})</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.agreedUnitPrice}
                    onChange={(e) =>
                      setDeliveryRows((prev) =>
                        prev.map((r, rIdx) =>
                          rIdx === idx
                            ? {
                                ...r,
                                agreedUnitPrice: Math.max(
                                  0,
                                  Number.parseFloat(e.target.value) || 0,
                                ),
                              }
                            : r,
                        ),
                      )
                    }
                  />
                </div>
                <div className="flex justify-end sm:col-span-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={deliveryRows.length === 1}
                    onClick={() =>
                      setDeliveryRows((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                    }
                  >
                    <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <Label htmlFor="del-notes">Teslimat Notu</Label>
            <Textarea
              id="del-notes"
              placeholder="İrsaliye, teslim alan kişi, raf konumu..."
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between border-t border-zinc-800 pt-3">
            <div className="text-xs text-zinc-400">
              Toplam Teslimat Tutarı:{' '}
              <span className="font-mono text-base font-bold text-amber-300">
                {formatCurrency(deliveryTotal, currency)}
              </span>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setDeliveryOpen(false)}>
                Vazgeç
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Kaydediliyor...' : 'Teslimatı Onayla'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Satış Bildir Modalı */}
      <Modal
        open={Boolean(saleTarget)}
        onClose={() => setSaleTarget(null)}
        title={saleTarget ? `Satış Bildir — ${saleTarget.projectName}` : 'Satış Bildir'}
        description="Bayinin sattığı adedi girin; stoktan düşülüp tahsil edilecek alacağınıza eklenir."
      >
        {saleTarget ? (
          <form onSubmit={handleSaleSubmit} className="space-y-4">
            {error ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sale-qty">Satılan Adet (Maks: {saleTarget.quantity})</Label>
                <Input
                  id="sale-qty"
                  type="number"
                  min={1}
                  max={saleTarget.quantity}
                  value={saleQty}
                  onChange={(e) =>
                    setSaleQty(
                      Math.min(
                        saleTarget.quantity,
                        Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                      ),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sale-price">Anlaşmalı Birim Fiyat ({currency})</Label>
                <Input
                  id="sale-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sale-note">Not</Label>
              <Input
                id="sale-note"
                placeholder="ör. Hafta sonu satışı"
                value={saleNote}
                onChange={(e) => setSaleNote(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-zinc-400">
                Doğacak Alacak:{' '}
                <strong className="font-mono text-amber-300">
                  {formatCurrency(saleQty * (Number.parseFloat(salePrice) || 0), currency)}
                </strong>
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setSaleTarget(null)}>
                  Vazgeç
                </Button>
                <Button type="submit" disabled={busy}>
                  Satışı Kaydet
                </Button>
              </div>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* İade Al Modalı */}
      <Modal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={returnTarget ? `Bayiden İade Al — ${returnTarget.projectName}` : 'İade Al'}
        description="Satılmayan ürünler bayiden düşülerek atölye mamul stoğunuza geri eklenir."
      >
        {returnTarget ? (
          <form onSubmit={handleReturnSubmit} className="space-y-4">
            {error ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor="ret-qty">İade Adedi (Bayide: {returnTarget.quantity})</Label>
              <Input
                id="ret-qty"
                type="number"
                min={1}
                max={returnTarget.quantity}
                value={returnQty}
                onChange={(e) =>
                  setReturnQty(
                    Math.min(
                      returnTarget.quantity,
                      Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                    ),
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ret-note">Not</Label>
              <Input
                id="ret-note"
                placeholder="İade sebebi"
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setReturnTarget(null)}>
                Vazgeç
              </Button>
              <Button type="submit" disabled={busy}>
                İadeyi Onayla
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Ödeme Tahsil Et Modalı */}
      <Modal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title={`Ödeme Tahsil Et — ${partner.name}`}
        description={`Mevcut bekleyen alacak: ${formatCurrency(summary.pendingReceivable, currency)}`}
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pay-amount">Tahsil Edilen Tutar ({currency})</Label>
              <Input
                id="pay-amount"
                type="number"
                min={0.01}
                step="0.01"
                required
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pay-method">Ödeme Yöntemi</Label>
              <Select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                <option value="BANK_TRANSFER">Havale / EFT</option>
                <option value="CASH">Nakit</option>
                <option value="POS_CARD">POS / Kart</option>
                <option value="OTHER">Diğer</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pay-note">Açıklama</Label>
            <Input
              id="pay-note"
              placeholder="ör. Aralık ayı mutabakat ödemesi"
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPaymentOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={busy}>
              Ödemeyi Kaydet
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
