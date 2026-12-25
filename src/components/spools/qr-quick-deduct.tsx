'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Layers, Minus, Scale, Trash2 } from 'lucide-react';
import type { PrinterDTO, SpoolDTO } from '@/lib/repository/types';
import { formatGrams } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  ProgressBar,
  Select,
} from '@/components/ui/primitives';

const QUICK_GRAMS = [10, 25, 50, 100];

export function QrQuickDeduct({
  initialSpool,
  printers,
  onDeduct,
  onWeighIn,
  onMarkEmpty,
  onAssignAms,
}: {
  initialSpool: SpoolDTO;
  printers: PrinterDTO[];
  onDeduct: (grams: number, note?: string) => Promise<SpoolDTO>;
  onWeighIn: (grossGrams: number, tareGrams?: number) => Promise<SpoolDTO>;
  onMarkEmpty: () => Promise<SpoolDTO>;
  onAssignAms: (slotId: string) => Promise<void>;
}) {
  const [spool, setSpool] = useState<SpoolDTO>(initialSpool);
  const [customGrams, setCustomGrams] = useState('35');
  const [grossScale, setGrossScale] = useState('');
  const [tareInput, setTareInput] = useState(
    initialSpool.tareWeightGrams !== null ? String(initialSpool.tareWeightGrams) : '200',
  );
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const allSlots = printers.flatMap((p) =>
    p.amsUnits.flatMap((u) =>
      u.slots.map((s) => ({
        id: s.id,
        label: `${p.name} — ${u.name} / Slot ${s.slotIndex}`,
      })),
    ),
  );

  const statusTone =
    spool.status === 'EMPTY' ? 'red' : spool.status === 'LOW' ? 'amber' : 'emerald';
  const statusLabel =
    spool.status === 'EMPTY' ? 'Tükendi' : spool.status === 'LOW' ? 'Kritik Stok' : 'Aktif';

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'ok', text: successText });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'İşlem gerçekleştirilemedi.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <Link
          href={`/spools/${spool.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Makara Detayı
        </Link>
        <Badge tone={statusTone}>{statusLabel}</Badge>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <div
            className="h-12 w-12 shrink-0 rounded-full border-2 border-zinc-700 shadow-inner"
            style={{ backgroundColor: spool.colorHex }}
          />
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              {spool.brand} · {spool.material}
            </p>
            <h1 className="truncate text-lg font-bold text-zinc-50">{spool.name}</h1>
            <p className="font-mono text-xs text-zinc-500">{spool.qrToken}</p>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-zinc-50" data-testid="qr-remaining">
              {formatGrams(spool.remainingGrams)}
            </span>
            <span className="text-xs text-zinc-400">
              / {formatGrams(spool.initialWeightGrams)}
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
                  : spool.colorHex === '#0F172A' || spool.colorHex === '#1E293B'
                    ? '#10b981'
                    : spool.colorHex
            }
          />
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

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Minus className="h-4 w-4 text-amber-400" />
          Hızlı Gramaj Düşümü
        </h2>
        <div className="grid grid-cols-4 gap-2">
          {QUICK_GRAMS.map((grams) => (
            <Button
              key={grams}
              variant="secondary"
              className="h-12 font-mono text-sm font-bold"
              disabled={busy || spool.remainingGrams === 0}
              onClick={() =>
                runAction(async () => {
                  const updated = await onDeduct(grams);
                  setSpool(updated);
                }, `${grams} g düşüldü.`)
              }
            >
              -{grams}g
            </Button>
          ))}
        </div>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const grams = Number.parseInt(customGrams, 10);
            if (!Number.isFinite(grams) || grams <= 0) return;
            void runAction(async () => {
              const updated = await onDeduct(grams, 'Özel mobil düşüm');
              setSpool(updated);
            }, `${grams} g düşüldü.`);
          }}
        >
          <Input
            type="number"
            min={1}
            max={10000}
            value={customGrams}
            onChange={(e) => setCustomGrams(e.target.value)}
            placeholder="Özel gramaj"
            aria-label="Özel düşüm gramajı"
          />
          <Button type="submit" disabled={busy || spool.remainingGrams === 0}>
            Düş
          </Button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Scale className="h-4 w-4 text-cyan-400" />
          Terazi ile Tartım Senkronu
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="gross">Brüt Ağırlık (g)</Label>
            <Input
              id="gross"
              type="number"
              min={0}
              value={grossScale}
              onChange={(e) => setGrossScale(e.target.value)}
              placeholder="ör. 680"
            />
          </div>
          <div>
            <Label htmlFor="tare">Boş Makara Dara (g)</Label>
            <Input
              id="tare"
              type="number"
              min={0}
              value={tareInput}
              onChange={(e) => setTareInput(e.target.value)}
              placeholder="200"
            />
          </div>
        </div>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          disabled={busy || grossScale === ''}
          onClick={() => {
            const gross = Number.parseInt(grossScale, 10);
            const tare = Number.parseInt(tareInput, 10);
            if (!Number.isFinite(gross) || gross < 0) return;
            void runAction(async () => {
              const updated = await onWeighIn(gross, Number.isFinite(tare) ? tare : undefined);
              setSpool(updated);
              setGrossScale('');
            }, 'Stok tartım değerine göre güncellendi.');
          }}
        >
          Stoku Senkronize Et
        </Button>
      </Card>

      {allSlots.length > 0 ? (
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Layers className="h-4 w-4 text-amber-400" />
            AMS Slotuna Tak
          </h2>
          <div className="flex gap-2">
            <Select
              value={selectedSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value)}
              aria-label="AMS slot seçimi"
            >
              <option value="">Slot seçin...</option>
              {allSlots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.label}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              disabled={busy || !selectedSlotId}
              onClick={() =>
                runAction(async () => {
                  await onAssignAms(selectedSlotId);
                }, 'Makara seçili AMS slotuna takıldı.')
              }
            >
              Tak
            </Button>
          </div>
        </Card>
      ) : null}

      <Button
        variant="danger"
        className="w-full"
        disabled={busy || spool.remainingGrams === 0}
        onClick={() =>
          runAction(async () => {
            const updated = await onMarkEmpty();
            setSpool(updated);
          }, 'Makara tükendi olarak işaretlendi.')
        }
      >
        <Trash2 className="h-4 w-4" />
        Makara Tükendi İşaretle
      </Button>
    </div>
  );
}
