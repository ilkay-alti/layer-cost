'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Play, Sparkles } from 'lucide-react';
import type { CreatePrintJobInput, PrintJobStatus, SpoolDTO } from '@/lib/repository/types';
import { checkJobFilamentAvailability } from '@/lib/production/mrp';
import { formatGrams } from '@/lib/format';
import { Button, Input, Label, Modal, Textarea } from '@/components/ui/primitives';

export function StartPrintJobDialog({
  open,
  onClose,
  defaultTitle,
  defaultQuantity = 1,
  defaultStatus = 'COMPLETED',
  projectId,
  printerId,
  printTimeSeconds,
  unitCogs,
  unitSalePrice,
  filaments,
  spools,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  defaultQuantity?: number;
  defaultStatus?: PrintJobStatus;
  projectId?: string | null;
  printerId?: string | null;
  printTimeSeconds: number;
  unitCogs: number;
  unitSalePrice: number;
  filaments: CreatePrintJobInput['filaments'];
  spools?: SpoolDTO[];
  onSubmit: (input: CreatePrintJobInput) => Promise<void>;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [status, setStatus] = useState<PrintJobStatus>(defaultStatus);
  const [quantity, setQuantity] = useState(Math.max(1, defaultQuantity));
  const [failurePct, setFailurePct] = useState(40);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plannedTotal = filaments.reduce((sum, f) => sum + f.plannedGrams * quantity, 0);
  const factor = status === 'FAILED' ? failurePct / 100 : status === 'COMPLETED' ? 1 : 0;
  const estimatedDeduct = Math.round(plannedTotal * factor);

  const mrpCheck = useMemo(
    () => (spools ? checkJobFilamentAvailability(filaments, quantity, spools) : null),
    [filaments, quantity, spools],
  );

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        projectId: projectId ?? null,
        printerId: printerId ?? null,
        title: title.trim() || defaultTitle,
        status,
        quantity,
        failureCompletionPct: status === 'FAILED' ? failurePct : null,
        actualPrintTimeSeconds: Math.round(printTimeSeconds * quantity * (factor || 1)),
        realizedCogs: Number((unitCogs * quantity * (factor || 1)).toFixed(2)),
        salePrice:
          status === 'COMPLETED' ? Number((unitSalePrice * quantity).toFixed(2)) : null,
        notes: notes || null,
        filaments,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Baskı kaydı oluşturulamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Baskı Kaydı Oluştur & Stoktan Düş"
      description="Bağlı makaralardan seçtiğiniz duruma göre gerçek zamanlı stok düşümü yapılır."
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        ) : null}

        <div className="space-y-1">
          <Label htmlFor="jb-title">Baskı Başlığı</Label>
          <Input
            id="jb-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="jb-qty">Adet</Label>
            <Input
              id="jb-qty"
              type="number"
              min={1}
              max={1000}
              value={quantity}
              onChange={(e) =>
                setQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Baskı Durumu</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant={status === 'PRINTING' ? 'primary' : 'secondary'}
                onClick={() => setStatus('PRINTING')}
              >
                <Play className="h-3.5 w-3.5" />
                Baskıda Başlat
              </Button>
              <Button
                size="sm"
                variant={status === 'QUEUED' ? 'primary' : 'secondary'}
                onClick={() => setStatus('QUEUED')}
              >
                <Clock className="h-3.5 w-3.5" />
                Sıraya Al
              </Button>
              <Button
                size="sm"
                variant={status === 'COMPLETED' ? 'success' : 'secondary'}
                onClick={() => setStatus('COMPLETED')}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Tamamlandı
              </Button>
              <Button
                size="sm"
                variant={status === 'FAILED' ? 'danger' : 'secondary'}
                onClick={() => setStatus('FAILED')}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Başarısız
              </Button>
            </div>
            {status === 'PRINTING' || status === 'QUEUED' ? (
              <p className="pt-1 text-[11px] text-cyan-300">
                Baskı bitiminde Parça QR kodunu okutarak tek tıkla tamamlayabilir veya hata
                bildirebilirsiniz (şimdi stok düşülmez).
              </p>
            ) : null}
          </div>
        </div>

        {status === 'FAILED' ? (
          <div className="space-y-2 rounded-lg border border-red-500/25 bg-red-500/5 p-3">
            <div className="flex justify-between text-xs">
              <Label htmlFor="jb-fail-pct">Hata Anında Tamamlanma Oranı</Label>
              <span className="font-mono font-semibold text-red-300">%{failurePct}</span>
            </div>
            <input
              id="jb-fail-pct"
              type="range"
              min={1}
              max={100}
              value={failurePct}
              onChange={(e) => setFailurePct(Number.parseInt(e.target.value, 10))}
              className="w-full accent-red-500"
            />
            <p className="text-[11px] text-zinc-400">
              Stoktan yalnızca harcanan kısım ({formatGrams(estimatedDeduct)}) düşülür.
            </p>
          </div>
        ) : null}

        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
          <div className="flex justify-between text-sm">
            <span className="text-zinc-400">Toplam Düşülecek Filament</span>
            <span className="font-mono font-bold text-amber-300">
              {formatGrams(estimatedDeduct)}
            </span>
          </div>
        </div>

        {mrpCheck?.hasShortage ? (
          <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Pre-Flight Stok Uyarısı (Yetersiz Filament)
            </p>
            <div className="space-y-1.5">
              {mrpCheck.shortages.map((item) => (
                <div
                  key={item.spoolId}
                  className="rounded-md border border-amber-500/20 bg-zinc-950/70 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium text-zinc-100">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-zinc-600"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      {item.spoolName}
                    </span>
                    <span className="font-mono text-red-300">
                      Eksik: {formatGrams(item.deficitGrams)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Gerekli: {formatGrams(item.requiredGrams)} · Mevcut:{' '}
                    {formatGrams(item.availableGrams)}
                  </p>
                  {item.alternativeSpool ? (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-300">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      Önerilen alternatif: {item.alternativeSpool.brand}{' '}
                      {item.alternativeSpool.name} (
                      {formatGrams(item.alternativeSpool.remainingGrams)})
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-amber-200/80">
              Uyarı engelleyici değildir; isterseniz yine de iş emrini açabilirsiniz.
            </p>
          </div>
        ) : null}

        <div className="space-y-1">
          <Label htmlFor="jb-notes">Notlar (İsteğe Bağlı)</Label>
          <Textarea
            id="jb-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Sipariş no, hata sebebi vb."
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" disabled={busy}>
            {busy
              ? 'Kaydediliyor...'
              : status === 'PRINTING' || status === 'QUEUED'
                ? 'İş Emrini Aç'
                : 'Onayla ve Stoktan Düş'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
