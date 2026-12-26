'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AlertTriangle, Download, Plus, QrCode, Search } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { buildSpoolsCsv, downloadCsv } from '@/lib/export/csv';
import { formatCurrency, formatGrams } from '@/lib/format';
import { FILAMENT_MATERIALS } from '@/lib/constants';
import type { SpoolDTO, UserSettingsDTO } from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';

const QrLabelDialog = dynamic(
  () => import('@/components/spools/qr-label-dialog').then((m) => m.QrLabelDialog),
  { ssr: false },
);
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  ProgressBar,
  Select,
  Textarea,
} from '@/components/ui/primitives';

export default function SpoolsPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [materialFilter, setMaterialFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('NON_ARCHIVED');
  const [createOpen, setCreateOpen] = useState(false);
  const [qrSpools, setQrSpools] = useState<SpoolDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Yeni makara formu
  const [brand, setBrand] = useState('Porima');
  const [name, setName] = useState('');
  const [material, setMaterial] = useState<SpoolDTO['material']>('PLA');
  const [colorHex, setColorHex] = useState('#F97316');
  const [colorName, setColorName] = useState('');
  const [initialWeight, setInitialWeight] = useState('1000');
  const [remainingWeight, setRemainingWeight] = useState('1000');
  const [tareWeight, setTareWeight] = useState('210');
  const [purchasePrice, setPurchasePrice] = useState('650');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [spoolList, userSettings] = await Promise.all([
        repo.listSpools(),
        repo.getSettings(),
      ]);
      setSpools(spoolList);
      setSettings(userSettings);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const filtered = useMemo(() => {
    return spools.filter((spool) => {
      if (statusFilter === 'NON_ARCHIVED' && spool.status === 'ARCHIVED') return false;
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'NON_ARCHIVED' &&
        spool.status !== statusFilter
      ) {
        return false;
      }
      if (materialFilter !== 'ALL' && spool.material !== materialFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay =
          `${spool.brand} ${spool.name} ${spool.material} ${spool.colorName ?? ''} ${spool.qrToken}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [spools, statusFilter, materialFilter, search]);

  const lowCount = useMemo(
    () => spools.filter((s) => s.status === 'LOW' || s.status === 'EMPTY').length,
    [spools],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const initG = Number.parseInt(initialWeight, 10);
    const remG = Number.parseInt(remainingWeight, 10);
    const tareG = tareWeight ? Number.parseInt(tareWeight, 10) : null;
    const price = Number.parseFloat(purchasePrice);
    if (!Number.isFinite(initG) || !Number.isFinite(remG) || remG > initG) {
      setError('Kalan gramaj başlangıç gramajından büyük olamaz.');
      return;
    }
    try {
      await repo.createSpool({
        brand,
        name,
        material,
        colorHex,
        colorName: colorName || null,
        initialWeightGrams: initG,
        remainingGrams: remG,
        tareWeightGrams: tareG,
        purchasePrice: Number.isFinite(price) ? price : 0,
        notes: notes || null,
      });
      setCreateOpen(false);
      setName('');
      setNotes('');
      notifyChanged();
      toast({ title: 'Makara eklendi', description: `${brand} ${name} stoğa kaydedildi.` });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Makara eklenemedi.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Makara Stoğu</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Filament envanteriniz, kritik stok uyarıları ve yazdırılabilir QR etiketler.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={filtered.length === 0}
            onClick={() => {
              const csv = buildSpoolsCsv(filtered, settings?.currency ?? 'TRY');
              downloadCsv('layercost-makara-stogu.csv', csv);
              toast({
                title: 'CSV indirildi',
                description: `${filtered.length} makara Excel uyumlu olarak dışa aktarıldı.`,
              });
            }}
          >
            <Download className="h-4 w-4" />
            CSV İndir
          </Button>
          <Button
            variant="secondary"
            disabled={filtered.length === 0}
            onClick={() => setQrSpools(filtered)}
          >
            <QrCode className="h-4 w-4" />
            Toplu QR Yazdır ({filtered.length})
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Yeni Makara
          </Button>
        </div>
      </div>

      {lowCount > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <span>
            <strong>{lowCount} makara</strong> kritik stok seviyesinde veya tükenmiş durumda.
            Baskı planlamadan önce yenilemeyi değerlendirin.
          </span>
        </div>
      ) : null}

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-500" />
            <Input
              className="pl-9"
              placeholder="Marka, ad veya QR ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={materialFilter} onChange={(e) => setMaterialFilter(e.target.value)}>
            <option value="ALL">Tüm Materyaller</option>
            {FILAMENT_MATERIALS.map((mat) => (
              <option key={mat} value={mat}>
                {mat}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="NON_ARCHIVED">Aktif / Kritik / Tükendi</option>
            <option value="ACTIVE">Sadece Aktif</option>
            <option value="LOW">Kritik Stok</option>
            <option value="EMPTY">Tükendi</option>
            <option value="ARCHIVED">Arşivlenenler</option>
            <option value="ALL">Tümü</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-44 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-400">
          Filtreye uyan makara bulunamadı.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((spool) => {
            const tone =
              spool.status === 'EMPTY'
                ? 'red'
                : spool.status === 'LOW'
                  ? 'amber'
                  : spool.status === 'ARCHIVED'
                    ? 'default'
                    : 'emerald';
            const statusText =
              spool.status === 'EMPTY'
                ? 'Tükendi'
                : spool.status === 'LOW'
                  ? 'Kritik'
                  : spool.status === 'ARCHIVED'
                    ? 'Arşiv'
                    : 'Aktif';
            const pricePerKg =
              spool.initialWeightGrams > 0
                ? (spool.purchasePrice / spool.initialWeightGrams) * 1000
                : 0;

            return (
              <Card key={spool.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-10 w-10 shrink-0 rounded-full border-2 border-zinc-700"
                        style={{ backgroundColor: spool.colorHex }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs text-zinc-400">
                          {spool.brand} · {spool.material}
                        </p>
                        <Link
                          href={`/spools/${spool.id}`}
                          className="block truncate text-base font-semibold text-zinc-100 hover:text-amber-300"
                        >
                          {spool.name}
                        </Link>
                      </div>
                    </div>
                    <Badge tone={tone}>{statusText}</Badge>
                  </div>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400">Kalan Filament</span>
                      <span className="font-mono font-semibold text-zinc-100">
                        {formatGrams(spool.remainingGrams)} /{' '}
                        {formatGrams(spool.initialWeightGrams)}
                      </span>
                    </div>
                    <ProgressBar
                      value={spool.remainingGrams}
                      max={spool.initialWeightGrams}
                      color={
                        spool.status === 'EMPTY'
                          ? '#ef4444'
                          : spool.status === 'LOW'
                            ? '#f59e0b'
                            : '#10b981'
                      }
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-zinc-800/80 pt-3">
                  <div className="text-xs text-zinc-400">
                    <span className="font-mono text-zinc-200">
                      {formatCurrency(pricePerKg, settings?.currency ?? 'TRY')}
                    </span>{' '}
                    / kg
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setQrSpools([spool])}
                      title="QR Etiket"
                    >
                      <QrCode className="h-4 w-4" />
                    </Button>
                    <Link href={`/spools/${spool.id}`}>
                      <Button variant="secondary" size="sm">
                        Detay
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Makara Ekle"
        description="Envanterinize yeni bir filament makarası kaydedin."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="sp-brand">Marka</Label>
              <Input
                id="sp-brand"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-material">Materyal</Label>
              <Select
                id="sp-material"
                value={material}
                onChange={(e) => setMaterial(e.target.value as SpoolDTO['material'])}
              >
                {FILAMENT_MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="sp-name">Makara Adı</Label>
            <Input
              id="sp-name"
              required
              placeholder="ör. PLA Matte Kömür"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="sp-color">Renk (HEX)</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value.toUpperCase())}
                  className="h-10 w-12 cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950 p-1"
                />
                <Input
                  id="sp-color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value.toUpperCase())}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-color-name">Renk Adı</Label>
              <Input
                id="sp-color-name"
                placeholder="ör. Turuncu"
                value={colorName}
                onChange={(e) => setColorName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="sp-init">Başlangıç (g)</Label>
              <Input
                id="sp-init"
                type="number"
                required
                min={1}
                value={initialWeight}
                onChange={(e) => setInitialWeight(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-rem">Kalan (g)</Label>
              <Input
                id="sp-rem"
                type="number"
                required
                min={0}
                value={remainingWeight}
                onChange={(e) => setRemainingWeight(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sp-tare">Dara (g)</Label>
              <Input
                id="sp-tare"
                type="number"
                min={0}
                value={tareWeight}
                onChange={(e) => setTareWeight(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="sp-price">Alış Fiyatı ({settings?.currency ?? 'TRY'})</Label>
            <Input
              id="sp-price"
              type="number"
              required
              min={0}
              step="0.01"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="sp-notes">Notlar</Label>
            <Textarea
              id="sp-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Baskı sıcaklığı, nem durumu vb."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Makarayı Kaydet</Button>
          </div>
        </form>
      </Modal>

      {qrSpools.length > 0 ? (
        <QrLabelDialog
          spools={qrSpools}
          open={qrSpools.length > 0}
          onClose={() => setQrSpools([])}
        />
      ) : null}
    </div>
  );
}
