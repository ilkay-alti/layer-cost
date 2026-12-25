'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, Plus, Store, Wallet } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { buildPartnersCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency } from '@/lib/format';
import type { PartnerType, SalesPartnerDTO, UserSettingsDTO } from '@/lib/repository/types';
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

const TYPE_LABELS: Record<PartnerType, string> = {
  CONSIGNMENT: 'Konsinye (Satış Sonrası)',
  WHOLESALE: 'Peşin / Toptan',
  ONLINE: 'Pazaryeri / Online',
};

export default function PartnersPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [partners, setPartners] = useState<SalesPartnerDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  // Yeni bayi formu
  const [name, setName] = useState('');
  const [type, setType] = useState<PartnerType>('CONSIGNMENT');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [defaultCommissionPct, setDefaultCommissionPct] = useState('20');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, s] = await Promise.all([repo.listPartners(), repo.getSettings()]);
      setPartners(list);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const totals = useMemo(() => {
    return partners.reduce(
      (acc, p) => {
        acc.stockQty += p.summary.currentStockQty;
        acc.stockValue += p.summary.consignmentStockValue;
        acc.totalReceivable += p.summary.totalReceivable;
        acc.totalCollected += p.summary.totalCollected;
        acc.pending += p.summary.pendingReceivable;
        return acc;
      },
      { stockQty: 0, stockValue: 0, totalReceivable: 0, totalCollected: 0, pending: 0 },
    );
  }, [partners]);

  const cur = settings?.currency ?? 'TRY';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await repo.createPartner({
      name,
      type,
      contactName: contactName || null,
      phone: phone || null,
      location: location || null,
      defaultCommissionPct: Number.parseFloat(defaultCommissionPct) || 0,
      notes: notes || null,
    });
    setCreateOpen(false);
    setName('');
    setContactName('');
    setPhone('');
    setLocation('');
    setNotes('');
    notifyChanged();
    toast({ title: 'Satış noktası eklendi', description: `${name} oluşturuldu.` });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Satış Noktaları & Konsinye
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Ürün bıraktığınız mağaza, kafe ve bayilerdeki stokları, satış bildirimlerini ve
            alacaklarınızı takip edin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={partners.length === 0}
            onClick={() => {
              const csv = buildPartnersCsv(partners, cur);
              downloadCsv('layercost-satis-noktalari.csv', csv);
              toast({ title: 'Satış noktaları CSV indirildi' });
            }}
          >
            <Download className="h-4 w-4" />
            CSV İndir
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Yeni Satış Noktası
          </Button>
        </div>
      </div>

      {/* Özet KPI'lar */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <span className="text-xs text-zinc-400">Bayilerdeki Toplam Stok</span>
          <p className="mt-1.5 font-mono text-2xl font-bold text-cyan-300">
            {totals.stockQty} adet
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Değer: {formatCurrency(totals.stockValue, cur)}
          </p>
        </Card>
        <Card className="p-5">
          <span className="text-xs text-zinc-400">Toplam Hakediş</span>
          <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-50">
            {formatCurrency(totals.totalReceivable, cur)}
          </p>
        </Card>
        <Card className="p-5">
          <span className="text-xs text-zinc-400">Tahsil Edilen</span>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400">
            {formatCurrency(totals.totalCollected, cur)}
          </p>
        </Card>
        <Card className="border-amber-500/30 bg-amber-500/5 p-5">
          <div className="flex items-center justify-between text-amber-300">
            <span className="text-xs font-medium">Toplam Bekleyen Alacak</span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-amber-300">
            {formatCurrency(totals.pending, cur)}
          </p>
        </Card>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-52 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      ) : partners.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="Henüz satış noktası yok"
          description="Ürün teslim ettiğiniz mağaza, kafe veya toptancıları ekleyip konsinye stok ve ödemelerini takip edin."
          action={<Button onClick={() => setCreateOpen(true)}>İlk Satış Noktasını Ekle</Button>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {partners.map((partner) => (
            <Card key={partner.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/partners/${partner.id}`}
                      className="text-base font-semibold text-zinc-100 hover:text-amber-300"
                    >
                      {partner.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {partner.location ?? partner.contactName ?? 'Konum belirtilmedi'}
                    </p>
                  </div>
                  <Badge tone={partner.type === 'CONSIGNMENT' ? 'cyan' : 'amber'}>
                    {partner.type === 'CONSIGNMENT'
                      ? 'Konsinye'
                      : partner.type === 'WHOLESALE'
                        ? 'Toptan'
                        : 'Online'}
                  </Badge>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs">
                  <div>
                    <span className="block text-zinc-500">Bayideki Stok</span>
                    <span className="font-mono text-sm font-semibold text-cyan-300">
                      {partner.summary.currentStockQty} adet
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Bekleyen Alacak</span>
                    <span className="font-mono text-sm font-semibold text-amber-300">
                      {formatCurrency(partner.summary.pendingReceivable, cur)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Teslim / Satılan</span>
                    <span className="font-mono text-zinc-200">
                      {partner.summary.deliveredTotalQty} / {partner.summary.soldTotalQty}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Tahsil Edilen</span>
                    <span className="font-mono text-emerald-400">
                      {formatCurrency(partner.summary.totalCollected, cur)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between pt-2">
                <span className="text-[11px] text-zinc-500">
                  Varsayılan pay: %{partner.defaultCommissionPct}
                </span>
                <Link href={`/partners/${partner.id}`}>
                  <Button size="sm" variant="secondary">
                    Detay & Cari
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Satış Noktası / Bayi Ekle"
        description="Konsinye (satış sonrası ödeme) veya toptan çalıştığınız noktaları kaydedin."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="pt-name">Mağaza / Bayi Adı</Label>
            <Input
              id="pt-name"
              required
              placeholder="ör. Kadıköy Hobi Kafe"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pt-type">Ödeme Modeli</Label>
              <Select
                id="pt-type"
                value={type}
                onChange={(e) => setType(e.target.value as PartnerType)}
              >
                <option value="CONSIGNMENT">{TYPE_LABELS.CONSIGNMENT}</option>
                <option value="WHOLESALE">{TYPE_LABELS.WHOLESALE}</option>
                <option value="ONLINE">{TYPE_LABELS.ONLINE}</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pt-comm">Varsayılan Bayi Payı (%)</Label>
              <Input
                id="pt-comm"
                type="number"
                min={0}
                max={90}
                value={defaultCommissionPct}
                onChange={(e) => setDefaultCommissionPct(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pt-contact">Yetkili Kişi</Label>
              <Input
                id="pt-contact"
                placeholder="ör. Mert Kaya"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pt-phone">Telefon</Label>
              <Input
                id="pt-phone"
                placeholder="05XX XXX XX XX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pt-loc">Konum / Adres</Label>
            <Input
              id="pt-loc"
              placeholder="Semt / Şehir"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pt-notes">Anlaşma Notları</Label>
            <Textarea
              id="pt-notes"
              placeholder="Ödeme günü, mutabakat şekli vb."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Kaydet</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
