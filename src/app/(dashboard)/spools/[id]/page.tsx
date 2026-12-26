'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Archive, ArrowLeft, QrCode, Scale, Smartphone } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency, formatDateTime, formatGrams } from '@/lib/format';
import type { SpoolDTO, SpoolTransactionDTO, UserSettingsDTO } from '@/lib/repository/types';
import { Badge, Button, Card, Input, Label, ProgressBar } from '@/components/ui/primitives';

const QrLabelDialog = dynamic(
  () => import('@/components/spools/qr-label-dialog').then((m) => m.QrLabelDialog),
  { ssr: false },
);

const TX_LABELS: Record<SpoolTransactionDTO['type'], string> = {
  INITIAL: 'İlk Kayıt',
  PRINT_DEDUCTION: 'Baskı Düşümü',
  QR_QUICK_DEDUCT: 'QR Hızlı Düşüm',
  MANUAL_ADJUSTMENT: 'Manuel Düzenleme',
  WEIGH_IN_SYNC: 'Tartım Senkronu',
  REVERSAL: 'Baskı İadesi',
};

export default function SpoolDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { repo, isReady, notifyChanged } = useWorkspace();
  const [spool, setSpool] = useState<SpoolDTO | null>(null);
  const [transactions, setTransactions] = useState<SpoolTransactionDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [deltaInput, setDeltaInput] = useState('-25');
  const [noteInput, setNoteInput] = useState('');
  const [grossInput, setGrossInput] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [detail, userSettings] = await Promise.all([
        repo.getSpoolDetail(params.id),
        repo.getSettings(),
      ]);
      setSpool(detail.spool);
      setTransactions(detail.transactions);
      setSettings(userSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Makara yüklenemedi.');
    }
  }, [repo, params.id]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load]);

  if (error) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <Link href="/spools" className="mt-4 inline-block">
          <Button variant="secondary" size="sm">
            Makaralara Dön
          </Button>
        </Link>
      </Card>
    );
  }

  if (!spool) {
    return <Card className="h-64 animate-pulse bg-zinc-900/60" />;
  }

  const handleManualAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const delta = Number.parseInt(deltaInput, 10);
    if (!Number.isFinite(delta) || delta === 0) return;
    await repo.adjustSpool(spool.id, {
      mode: 'DELTA',
      deltaGrams: delta,
      note: noteInput || undefined,
    });
    setNoteInput('');
    notifyChanged();
    await load();
  };

  const handleWeighIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const gross = Number.parseInt(grossInput, 10);
    if (!Number.isFinite(gross) || gross < 0) return;
    await repo.adjustSpool(spool.id, { mode: 'WEIGH_IN', grossScaleGrams: gross });
    setGrossInput('');
    notifyChanged();
    await load();
  };

  const handleArchive = async () => {
    await repo.deleteSpool(spool.id);
    notifyChanged();
    router.push('/spools');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/spools"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Makara Stoğuna Dön
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link href={`/s/${spool.qrToken}`}>
            <Button variant="secondary" size="sm">
              <Smartphone className="h-4 w-4" />
              QR Mobil Görünüm
            </Button>
          </Link>
          <Button variant="secondary" size="sm" onClick={() => setQrOpen(true)}>
            <QrCode className="h-4 w-4" />
            QR Etiket Yazdır
          </Button>
          {spool.status !== 'ARCHIVED' ? (
            <Button variant="danger" size="sm" onClick={handleArchive}>
              <Archive className="h-4 w-4" />
              Arşivle
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <span
                className="h-14 w-14 shrink-0 rounded-full border-2 border-zinc-700"
                style={{ backgroundColor: spool.colorHex }}
              />
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  {spool.brand} · {spool.material} {spool.subtype ?? ''}
                </p>
                <h1 className="text-2xl font-bold text-zinc-50">{spool.name}</h1>
                <p className="font-mono text-xs text-zinc-500">{spool.qrToken}</p>
              </div>
            </div>
            <Badge
              tone={
                spool.status === 'EMPTY' ? 'red' : spool.status === 'LOW' ? 'amber' : 'emerald'
              }
            >
              {spool.status === 'EMPTY'
                ? 'Tükendi'
                : spool.status === 'LOW'
                  ? 'Kritik Stok'
                  : spool.status === 'ARCHIVED'
                    ? 'Arşiv'
                    : 'Aktif'}
            </Badge>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
              <p className="text-xs text-zinc-400">Kalan</p>
              <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
                {formatGrams(spool.remainingGrams)}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
              <p className="text-xs text-zinc-400">Başlangıç</p>
              <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
                {formatGrams(spool.initialWeightGrams)}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
              <p className="text-xs text-zinc-400">Alış Fiyatı</p>
              <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
                {formatCurrency(spool.purchasePrice, settings?.currency ?? 'TRY')}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
              <p className="text-xs text-zinc-400">Boş Dara</p>
              <p className="mt-1 font-mono text-lg font-bold text-zinc-100">
                {spool.tareWeightGrams !== null ? formatGrams(spool.tareWeightGrams) : '—'}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <ProgressBar value={spool.remainingGrams} max={spool.initialWeightGrams} />
          </div>

          {spool.notes ? (
            <p className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-sm text-zinc-300">
              {spool.notes}
            </p>
          ) : null}
        </Card>

        <Card className="space-y-5 p-6">
          <form onSubmit={handleManualAdjust} className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-100">Manuel Stok Hareketi</h2>
            <div className="space-y-1">
              <Label htmlFor="delta">Miktar (g) — düşüm için eksi girin</Label>
              <Input
                id="delta"
                type="number"
                value={deltaInput}
                onChange={(e) => setDeltaInput(e.target.value)}
              />
            </div>
            <Input
              placeholder="Not (ör. test baskısı)"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
            <Button type="submit" variant="primary" className="w-full" size="sm">
              Hareketi Kaydet
            </Button>
          </form>

          <div className="border-t border-zinc-800 pt-4">
            <form onSubmit={handleWeighIn} className="space-y-3">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
                <Scale className="h-4 w-4 text-cyan-400" />
                Terazi Senkronizasyonu
              </h2>
              <Input
                type="number"
                min={0}
                placeholder={`Brüt ağırlık (Dara: ${spool.tareWeightGrams ?? 0} g)`}
                value={grossInput}
                onChange={(e) => setGrossInput(e.target.value)}
              />
              <Button type="submit" variant="secondary" className="w-full" size="sm">
                Tartımı Uygula
              </Button>
            </form>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-zinc-100">
          Stok Hareket Defteri (Ledger)
        </h2>
        {transactions.length === 0 ? (
          <p className="text-sm text-zinc-400">Henüz hareket kaydı bulunmuyor.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                <tr>
                  <th className="py-2 pr-4">Tarih</th>
                  <th className="py-2 pr-4">Tür</th>
                  <th className="py-2 pr-4">Değişim</th>
                  <th className="py-2 pr-4">Kalan</th>
                  <th className="py-2">Açıklama</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-zinc-400">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={tx.type === 'REVERSAL' ? 'cyan' : 'default'}>
                        {TX_LABELS[tx.type]}
                      </Badge>
                    </td>
                    <td
                      className={`py-3 pr-4 font-mono font-semibold ${
                        tx.deltaGrams < 0 ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {tx.deltaGrams > 0 ? '+' : ''}
                      {formatGrams(tx.deltaGrams)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-zinc-200">
                      {formatGrams(tx.balanceAfterGrams)}
                    </td>
                    <td className="py-3 text-zinc-300">{tx.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {qrOpen ? (
        <QrLabelDialog spools={[spool]} open={qrOpen} onClose={() => setQrOpen(false)} />
      ) : null}
    </div>
  );
}
