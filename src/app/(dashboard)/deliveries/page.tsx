'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  Package,
  Plus,
  Printer,
  Send,
  Truck,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { buildAllDeliveriesCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { computeAgreedUnitPrice } from '@/lib/services/production-partner-service';
import type {
  DeliveryStatus,
  PartnerDeliveryDTO,
  PartnerType,
  ProjectDTO,
  SalesPartnerDTO,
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
  Select,
  Textarea,
} from '@/components/ui/primitives';

const STATUS_META: Record<
  DeliveryStatus,
  { label: string; tone: 'amber' | 'cyan' | 'emerald' | 'red' }
> = {
  PREPARING: { label: 'Hazırlanıyor', tone: 'amber' },
  IN_TRANSIT: { label: 'Yolda / Kargoda', tone: 'cyan' },
  DELIVERED: { label: 'Teslim Edildi', tone: 'emerald' },
  CANCELLED: { label: 'İptal Edildi', tone: 'red' },
};

export default function DeliveriesPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [deliveries, setDeliveries] = useState<PartnerDeliveryDTO[]>([]);
  const [partners, setPartners] = useState<SalesPartnerDTO[]>([]);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Yeni sevkiyat modalı
  const [createOpen, setCreateOpen] = useState(false);
  const [partnerId, setPartnerId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [qty, setQty] = useState(2);
  const [initialStatus, setInitialStatus] = useState<'PREPARING' | 'IN_TRANSIT' | 'DELIVERED'>(
    'PREPARING',
  );
  const [billingMode, setBillingMode] = useState<PartnerType>('CONSIGNMENT');
  const [shelfPrice, setShelfPrice] = useState(0);
  const [commissionPct, setCommissionPct] = useState(20);
  const [agreedUnitPrice, setAgreedUnitPrice] = useState(0);
  const [trackingCode, setTrackingCode] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Durum ilerletme modalı (Takip no / Teslim alan)
  const [transitionTarget, setTransitionTarget] = useState<{
    delivery: PartnerDeliveryDTO;
    nextStatus: 'IN_TRANSIT' | 'DELIVERED';
  } | null>(null);
  const [transitionTracking, setTransitionTracking] = useState('');
  const [transitionRecipient, setTransitionRecipient] = useState('');

  // Yazdırılabilir İrsaliye
  const [printSlip, setPrintSlip] = useState<PartnerDeliveryDTO | null>(null);
  const defaultsInitializedRef = useRef(false);
  const printTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (printTimerRef.current) {
        clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [delList, partnerList, projectList, s] = await Promise.all([
        repo.listDeliveries(),
        repo.listPartners(),
        repo.listProjects(),
        repo.getSettings(),
      ]);
      setDeliveries(delList);
      setPartners(partnerList);
      setProjects(projectList);
      setSettings(s);

      if (!defaultsInitializedRef.current) {
        defaultsInitializedRef.current = true;
        if (partnerList[0]) {
          setPartnerId(partnerList[0].id);
          setBillingMode(partnerList[0].type);
          setCommissionPct(partnerList[0].defaultCommissionPct);
        }
        if (projectList[0]) {
          setProjectId(projectList[0].id);
          const shelf = Math.round(projectList[0].suggestedRetailPrice);
          const comm = partnerList[0]?.defaultCommissionPct ?? 0;
          setShelfPrice(shelf);
          setAgreedUnitPrice(computeAgreedUnitPrice(shelf, comm));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const counts = useMemo(
    () => ({
      PREPARING: deliveries.filter((d) => d.status === 'PREPARING').length,
      IN_TRANSIT: deliveries.filter((d) => d.status === 'IN_TRANSIT').length,
      DELIVERED: deliveries.filter((d) => d.status === 'DELIVERED').length,
      CANCELLED: deliveries.filter((d) => d.status === 'CANCELLED').length,
    }),
    [deliveries],
  );

  const filtered = useMemo(
    () =>
      statusFilter === 'ALL' ? deliveries : deliveries.filter((d) => d.status === statusFilter),
    [deliveries, statusFilter],
  );

  const cur = settings?.currency ?? 'TRY';

  const handleCreateDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerId || !projectId) return;
    setFormError(null);
    try {
      await repo.deliverToPartner(partnerId, {
        status: initialStatus,
        billingMode,
        trackingCode: trackingCode || null,
        notes: notes || null,
        items: [
          {
            projectId,
            quantity: qty,
            shelfPrice: shelfPrice > 0 ? shelfPrice : null,
            commissionPct,
            agreedUnitPrice,
          },
        ],
      });
      setCreateOpen(false);
      setTrackingCode('');
      setNotes('');
      notifyChanged();
      toast({
        title: 'Sevkiyat oluşturuldu',
        description:
          initialStatus === 'DELIVERED'
            ? 'Teslim edildi; bayi stoğuna aktarıldı.'
            : 'Atölye stoğundan rezerve edildi; sevkiyat hattına eklendi.',
      });
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sevkiyat oluşturulamadı.');
    }
  };

  const handleConfirmTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transitionTarget) return;
    setBusyId(transitionTarget.delivery.id);
    try {
      await repo.transitionDelivery(transitionTarget.delivery.id, {
        nextStatus: transitionTarget.nextStatus,
        trackingCode: transitionTracking || undefined,
        recipientName: transitionRecipient || undefined,
      });
      setTransitionTarget(null);
      notifyChanged();
      toast({
        title:
          transitionTarget.nextStatus === 'DELIVERED'
            ? 'Teslimat onaylandı'
            : 'Sevkiyat yola çıktı',
        description:
          transitionTarget.nextStatus === 'DELIVERED'
            ? 'Ürünler satış noktasının stoğuna işlendi.'
            : 'Kargo / kurye süreci başladı.',
      });
      await load();
    } catch (err) {
      toast({
        title: 'Hata',
        description: err instanceof Error ? err.message : 'Durum güncellenemedi.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (delivery: PartnerDeliveryDTO) => {
    setBusyId(delivery.id);
    try {
      await repo.transitionDelivery(delivery.id, { nextStatus: 'CANCELLED' });
      notifyChanged();
      toast({
        title: 'Sevkiyat iptal edildi',
        description: 'Rezerve edilen mamul stok atölyeye geri eklendi.',
        tone: 'info',
      });
      await load();
    } catch (err) {
      toast({
        title: 'İptal edilemedi',
        description: err instanceof Error ? err.message : 'Hata oluştu.',
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge tone="cyan">Aşama 3 · Dağıtım & Sevkiyat</Badge>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-50">
            Teslimatlar & Kargo Hattı
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Paketleme → Kargo/Kurye → Teslim Edildi aşamalarını yönetin; teslim anında bayi
            stoğu otomatik güncellenir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={filtered.length === 0}
            onClick={() => {
              const csv = buildAllDeliveriesCsv(filtered, cur);
              downloadCsv('layercost-sevkiyatlar.csv', csv);
              toast({
                title: 'Sevkiyat CSV indirildi',
                description: `${filtered.length} sevkiyat kaydı dışa aktarıldı.`,
              });
            }}
          >
            <Download className="h-4 w-4" />
            CSV İndir
          </Button>
          <Button
            disabled={partners.length === 0 || projects.length === 0}
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Yeni Sevkiyat Oluştur
          </Button>
        </div>
      </div>

      {/* Aşama KPI Kartları */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'PREPARING' ? 'ALL' : 'PREPARING')}
          className="text-left cursor-pointer"
        >
          <Card
            className={`p-4 transition-colors ${statusFilter === 'PREPARING' ? 'border-amber-500' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs text-amber-300">
              <Package className="h-4 w-4" />
              1. Hazırlanıyor
            </span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-50">
              {counts.PREPARING}
            </p>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'IN_TRANSIT' ? 'ALL' : 'IN_TRANSIT')}
          className="text-left cursor-pointer"
        >
          <Card
            className={`p-4 transition-colors ${statusFilter === 'IN_TRANSIT' ? 'border-cyan-500' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs text-cyan-300">
              <Truck className="h-4 w-4" />
              2. Yolda / Kargoda
            </span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-50">
              {counts.IN_TRANSIT}
            </p>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'DELIVERED' ? 'ALL' : 'DELIVERED')}
          className="text-left cursor-pointer"
        >
          <Card
            className={`p-4 transition-colors ${statusFilter === 'DELIVERED' ? 'border-emerald-500' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              3. Teslim Edildi
            </span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-50">
              {counts.DELIVERED}
            </p>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className="text-left cursor-pointer"
        >
          <Card className="p-4">
            <span className="text-xs text-zinc-400">Toplam Sevkiyat</span>
            <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-200">
              {deliveries.length}
            </p>
          </Card>
        </button>
      </div>

      {loading ? (
        <Card className="h-64 animate-pulse bg-zinc-900/60" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" />}
          title="Bu aşamada teslimat bulunmuyor"
          description="Yeni sevkiyat oluşturarak atölye stoğunuzdan satış noktalarına gönderim başlatın."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((del) => {
            const meta = STATUS_META[del.status];
            return (
              <Card key={del.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Link
                        href={`/partners/${del.partnerId}`}
                        className="text-base font-semibold text-zinc-100 hover:text-amber-300"
                      >
                        {del.partnerName ?? 'Satış Noktası'}
                      </Link>
                      <Badge tone="default">
                        {del.billingMode === 'CONSIGNMENT'
                          ? 'Konsinye'
                          : del.billingMode === 'WHOLESALE'
                            ? 'Toptan'
                            : 'Online'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      Tarih: {formatDateTime(del.deliveryDate)}
                      {del.trackingCode ? ` · Takip: ${del.trackingCode}` : ''}
                      {del.recipientName ? ` · Teslim Alan: ${del.recipientName}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold text-amber-300">
                      {formatCurrency(del.totalAgreedAmount, cur)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPrintSlip(del);
                        if (printTimerRef.current) clearTimeout(printTimerRef.current);
                        printTimerRef.current = setTimeout(() => {
                          if (typeof window !== 'undefined') window.print();
                        }, 100);
                      }}
                      title="İrsaliye Yazdır"
                    >
                      <Printer className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Adım Göstergesi */}
                {del.status !== 'CANCELLED' ? (
                  <div className="mt-4 grid grid-cols-3 gap-2 text-[11px]">
                    <div
                      className={`rounded-lg border px-3 py-1.5 ${
                        del.status === 'PREPARING'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      1. Hazırlandı (Stok Rezerve)
                    </div>
                    <div
                      className={`rounded-lg border px-3 py-1.5 ${
                        del.status === 'IN_TRANSIT'
                          ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                          : del.status === 'DELIVERED'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                      }`}
                    >
                      2. Yolda / Kargoda
                    </div>
                    <div
                      className={`rounded-lg border px-3 py-1.5 ${
                        del.status === 'DELIVERED'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                      }`}
                    >
                      3. Teslim Edildi (Bayi Stoğunda)
                    </div>
                  </div>
                ) : null}

                <div className="mt-3 space-y-1 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs">
                  {del.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-zinc-300">
                      <span>
                        {item.projectNameSnapshot} × <strong>{item.quantity} adet</strong>
                      </span>
                      <span className="font-mono">
                        {formatCurrency(item.agreedUnitPrice, cur)} / ad.
                      </span>
                    </div>
                  ))}
                  {del.notes ? (
                    <p className="pt-1 text-[11px] text-zinc-500">{del.notes}</p>
                  ) : null}
                </div>

                {del.status === 'PREPARING' || del.status === 'IN_TRANSIT' ? (
                  <div className="mt-4 flex flex-wrap justify-end gap-2">
                    {del.status === 'PREPARING' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === del.id}
                        onClick={() => {
                          setTransitionTracking(del.trackingCode ?? '');
                          setTransitionRecipient('');
                          setTransitionTarget({ delivery: del, nextStatus: 'IN_TRANSIT' });
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Yola Çıkar
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="success"
                      disabled={busyId === del.id}
                      onClick={() => {
                        setTransitionTracking(del.trackingCode ?? '');
                        setTransitionRecipient(del.recipientName ?? '');
                        setTransitionTarget({ delivery: del, nextStatus: 'DELIVERED' });
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Teslim Edildi Onayla
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === del.id}
                      onClick={() => void handleCancel(del)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      İptal (Stoğa İade)
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {/* Yeni Sevkiyat Modalı */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Sevkiyat Oluştur"
        description="Hazırlanıyor veya Yolda seçildiğinde atölye stoğu rezerve edilir; Teslim Edildi anında bayi stoğuna geçer."
      >
        <form onSubmit={handleCreateDelivery} className="space-y-4">
          {formError ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {formError}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="nd-partner">Satış Noktası</Label>
              <Select
                id="nd-partner"
                value={partnerId}
                onChange={(e) => {
                  const p = partners.find((x) => x.id === e.target.value);
                  setPartnerId(e.target.value);
                  if (p) {
                    setBillingMode(p.type);
                    setCommissionPct(p.defaultCommissionPct);
                    setAgreedUnitPrice(
                      computeAgreedUnitPrice(shelfPrice, p.defaultCommissionPct),
                    );
                  }
                }}
              >
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="nd-status">Başlangıç Aşaması</Label>
              <Select
                id="nd-status"
                value={initialStatus}
                onChange={(e) =>
                  setInitialStatus(e.target.value as 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED')
                }
              >
                <option value="PREPARING">1. Hazırlanıyor (Paketleme)</option>
                <option value="IN_TRANSIT">2. Yolda / Kargoda</option>
                <option value="DELIVERED">3. Elden Hemen Teslim Edildi</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="nd-proj">Parça</Label>
              <Select
                id="nd-proj"
                value={projectId}
                onChange={(e) => {
                  const pr = projects.find((x) => x.id === e.target.value);
                  setProjectId(e.target.value);
                  if (pr) {
                    const shelf = Math.round(pr.suggestedRetailPrice);
                    setShelfPrice(shelf);
                    setAgreedUnitPrice(computeAgreedUnitPrice(shelf, commissionPct));
                  }
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stok: {p.warehouseStockQty})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="nd-qty">Adet</Label>
              <Input
                id="nd-qty"
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="nd-shelf">Raf Fiyatı</Label>
              <Input
                id="nd-shelf"
                type="number"
                min={0}
                value={shelfPrice}
                onChange={(e) => {
                  const s = Math.max(0, Number.parseFloat(e.target.value) || 0);
                  setShelfPrice(s);
                  setAgreedUnitPrice(computeAgreedUnitPrice(s, commissionPct));
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="nd-comm">Bayi Payı (%)</Label>
              <Input
                id="nd-comm"
                type="number"
                min={0}
                max={90}
                value={commissionPct}
                onChange={(e) => {
                  const c = Math.min(90, Math.max(0, Number.parseFloat(e.target.value) || 0));
                  setCommissionPct(c);
                  setAgreedUnitPrice(computeAgreedUnitPrice(shelfPrice, c));
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="nd-agreed">Anlaşma ({cur})</Label>
              <Input
                id="nd-agreed"
                type="number"
                min={0}
                step="0.01"
                value={agreedUnitPrice}
                onChange={(e) => setAgreedUnitPrice(Number.parseFloat(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="nd-track">Kargo Takip / Kurye Kodu (İsteğe Bağlı)</Label>
            <Input
              id="nd-track"
              placeholder="ör. YK-123456 veya Kurye Ahmet"
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="nd-notes">Notlar</Label>
            <Textarea
              id="nd-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paketleme veya teslimat notu"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Sevkiyatı Kaydet</Button>
          </div>
        </form>
      </Modal>

      {/* Durum İlerletme Modalı */}
      <Modal
        open={Boolean(transitionTarget)}
        onClose={() => setTransitionTarget(null)}
        title={
          transitionTarget?.nextStatus === 'DELIVERED'
            ? 'Teslim Edildi Onayı'
            : 'Sevkiyatı Yola Çıkar'
        }
        description={
          transitionTarget?.nextStatus === 'DELIVERED'
            ? 'Onaylandığında ürünler satış noktasının konsinye/toptan stoğuna işlenir.'
            : 'Kargo takip numarası veya kurye bilgisi ekleyebilirsiniz.'
        }
      >
        <form onSubmit={handleConfirmTransition} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="tr-track">Kargo Takip / Kurye</Label>
            <Input
              id="tr-track"
              placeholder="ör. YK-987654"
              value={transitionTracking}
              onChange={(e) => setTransitionTracking(e.target.value)}
            />
          </div>
          {transitionTarget?.nextStatus === 'DELIVERED' ? (
            <div className="space-y-1">
              <Label htmlFor="tr-recip">Teslim Alan Kişi</Label>
              <Input
                id="tr-recip"
                placeholder="ör. Mert Kaya"
                value={transitionRecipient}
                onChange={(e) => setTransitionRecipient(e.target.value)}
              />
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTransitionTarget(null)}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={Boolean(busyId)}>
              Onayla
            </Button>
          </div>
        </form>
      </Modal>

      {/* Yazdırılabilir İrsaliye / Teslimat Fişi */}
      {printSlip ? (
        <div className="print-only p-8 text-zinc-950">
          <h1 className="text-xl font-bold">LayerCost — Teslimat & Konsinye İrsaliyesi</h1>
          <p className="mt-1 text-xs">
            Satış Noktası: <strong>{printSlip.partnerName}</strong> · Tarih:{' '}
            {formatDateTime(printSlip.deliveryDate)}
          </p>
          {printSlip.trackingCode ? (
            <p className="text-xs">Takip / Kurye: {printSlip.trackingCode}</p>
          ) : null}
          <table className="mt-5 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="py-2">Parça</th>
                <th className="py-2">Adet</th>
                <th className="py-2">Birim Fiyat</th>
                <th className="py-2 text-right">Toplam</th>
              </tr>
            </thead>
            <tbody>
              {printSlip.items.map((item) => (
                <tr key={item.id} className="border-b border-zinc-300">
                  <td className="py-2">{item.projectNameSnapshot}</td>
                  <td className="py-2">{item.quantity}</td>
                  <td className="py-2">{formatCurrency(item.agreedUnitPrice, cur)}</td>
                  <td className="py-2 text-right">
                    {formatCurrency(item.quantity * item.agreedUnitPrice, cur)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-right text-sm font-bold">
            Genel Toplam: {formatCurrency(printSlip.totalAgreedAmount, cur)}
          </p>
          <div className="mt-10 grid grid-cols-2 gap-8 text-xs">
            <div className="border-t border-zinc-500 pt-2">Teslim Eden İmza</div>
            <div className="border-t border-zinc-500 pt-2">
              Teslim Alan ({printSlip.recipientName ?? 'Ad Soyad / İmza'})
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
