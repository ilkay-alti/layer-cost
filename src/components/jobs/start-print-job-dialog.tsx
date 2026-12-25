'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Play } from 'lucide-react';
import type { CreatePrintJobInput, PrintJobStatus } from '@/lib/repository/types';
import { formatGrams } from '@/lib/format';
import { Button, Input, Label, Modal, Textarea } from '@/components/ui/primitives';

export function StartPrintJobDialog({
  open,
  onClose,
  defaultTitle,
  projectId,
  printerId,
  printTimeSeconds,
  unitCogs,
  unitSalePrice,
  filaments,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  projectId?: string | null;
  printerId?: string | null;
  printTimeSeconds: number;
  unitCogs: number;
  unitSalePrice: number;
  filaments: CreatePrintJobInput['filaments'];
  onSubmit: (input: CreatePrintJobInput) => Promise<void>;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [status, setStatus] = useState<PrintJobStatus>('COMPLETED');
  const [quantity, setQuantity] = useState(1);
  const [failurePct, setFailurePct] = useState(40);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plannedTotal = filaments.reduce((sum, f) => sum + f.plannedGrams * quantity, 0);
  const factor = status === 'FAILED' ? failurePct / 100 : status === 'COMPLETED' ? 1 : 0;
  const estimatedDeduct = Math.round(plannedTotal * factor);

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
