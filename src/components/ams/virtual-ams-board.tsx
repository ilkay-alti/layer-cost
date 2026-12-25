'use client';

import { useState } from 'react';
import { Disc3, Layers, Plus, Unlink } from 'lucide-react';
import type { AmsSlotDTO, PrinterDTO, SpoolDTO } from '@/lib/repository/types';
import { formatGrams } from '@/lib/format';
import { Badge, Button, Card, Modal, ProgressBar } from '@/components/ui/primitives';

export function VirtualAmsBoard({
  printers,
  spools,
  onAssign,
}: {
  printers: PrinterDTO[];
  spools: SpoolDTO[];
  onAssign: (slotId: string, spoolId: string | null) => Promise<void>;
}) {
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>(printers[0]?.id ?? '');
  const [activeSlot, setActiveSlot] = useState<{
    slot: AmsSlotDTO;
    unitName: string;
    printerName: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedPrinter =
    printers.find((p) => p.id === selectedPrinterId) ?? printers[0] ?? null;

  const spoolById = new Map(spools.map((s) => [s.id, s]));
  const slotLocationBySpoolId = new Map<string, string>();
  for (const printer of printers) {
    for (const unit of printer.amsUnits) {
      for (const slot of unit.slots) {
        if (slot.spoolId) {
          slotLocationBySpoolId.set(
            slot.spoolId,
            `${printer.name} · ${unit.name} Slot ${slot.slotIndex}`,
          );
        }
      }
    }
  }

  const pickableSpools = spools.filter((s) => s.status !== 'ARCHIVED');

  const handleAssign = async (slotId: string, spoolId: string | null) => {
    setBusy(true);
    try {
      await onAssign(slotId, spoolId);
      setActiveSlot(null);
    } finally {
      setBusy(false);
    }
  };

  if (!selectedPrinter) {
    return (
      <Card className="p-8 text-center text-sm text-zinc-400">
        Henüz yazıcı tanımlanmadı. Ayarlar sayfasından ilk yazıcınızı ekleyebilirsiniz.
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {printers.map((printer) => (
          <Button
            key={printer.id}
            variant={printer.id === selectedPrinter.id ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setSelectedPrinterId(printer.id)}
          >
            {printer.name}
            {printer.modelId ? (
              <span className="ml-1 font-mono text-[10px] opacity-75">({printer.modelId})</span>
            ) : null}
          </Button>
        ))}
      </div>

      <div className="space-y-5">
        {selectedPrinter.amsUnits.map((unit) => (
          <Card key={unit.id} className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-amber-400">
                  {unit.type === 'AMS' ? (
                    <Layers className="h-4 w-4" />
                  ) : (
                    <Disc3 className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">{unit.name}</h2>
                  <p className="text-xs text-zinc-500">
                    {unit.type === 'AMS' ? '4 Yuvalı Otomatik Besleme' : 'Tekli Harici Tutucu'}
                  </p>
                </div>
              </div>
              <Badge tone="default">
                {unit.slots.filter((s) => s.spoolId).length} / {unit.slots.length} Dolu
              </Badge>
            </div>

            <div
              className={
                unit.type === 'AMS'
                  ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'
                  : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
              }
            >
              {unit.slots.map((slot) => {
                const spool = slot.spoolId ? spoolById.get(slot.spoolId) : null;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    data-testid={`ams-slot-${slot.id}`}
                    onClick={() =>
                      setActiveSlot({
                        slot,
                        unitName: unit.name,
                        printerName: selectedPrinter.name,
                      })
                    }
                    className="group flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 text-left transition-all hover:border-amber-500/50 hover:bg-zinc-900/90 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold uppercase text-zinc-500">
                        Slot {slot.slotIndex}
                      </span>
                      {spool ? (
                        <Badge
                          tone={
                            spool.status === 'EMPTY'
                              ? 'red'
                              : spool.status === 'LOW'
                                ? 'amber'
                                : 'emerald'
                          }
                          className="text-[10px]"
                        >
                          {spool.material}
                        </Badge>
                      ) : (
                        <Badge tone="default" className="text-[10px]">
                          Boş
                        </Badge>
                      )}
                    </div>

                    {spool ? (
                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-9 w-9 shrink-0 rounded-full border-2 border-zinc-700"
                            style={{ backgroundColor: spool.colorHex }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-zinc-100">
                              {spool.name}
                            </p>
                            <p className="truncate text-xs text-zinc-400">{spool.brand}</p>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-zinc-400">
                            <span>Kalan</span>
                            <span className="font-mono font-medium text-zinc-200">
                              {formatGrams(spool.remainingGrams)}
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
                    ) : (
                      <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 py-5 text-zinc-500 transition-colors group-hover:border-amber-500/40 group-hover:text-amber-300">
                        <Plus className="h-5 w-5" />
                        <span className="mt-1 text-xs font-medium">Makara Tak</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(activeSlot)}
        onClose={() => setActiveSlot(null)}
        title={
          activeSlot
            ? `${activeSlot.unitName} — Slot ${activeSlot.slot.slotIndex}`
            : 'Slot Düzenle'
        }
        description="Bir makara seçin. Başka slotta takılıysa otomatik olarak buraya taşınır."
      >
        {activeSlot ? (
          <div className="space-y-3">
            {activeSlot.slot.spoolId ? (
              <Button
                variant="danger"
                className="w-full"
                disabled={busy}
                onClick={() => handleAssign(activeSlot.slot.id, null)}
              >
                <Unlink className="h-4 w-4" />
                Bu Slottaki Makarayı Çıkar
              </Button>
            ) : null}

            <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
              {pickableSpools.map((spool) => {
                const currentLoc = slotLocationBySpoolId.get(spool.id);
                const isHere = activeSlot.slot.spoolId === spool.id;
                return (
                  <button
                    key={spool.id}
                    type="button"
                    disabled={busy || isHere}
                    onClick={() => handleAssign(activeSlot.slot.id, spool.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-left transition-colors hover:border-amber-500/50 disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-7 w-7 shrink-0 rounded-full border border-zinc-600"
                        style={{ backgroundColor: spool.colorHex }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {spool.name}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {spool.brand} · {spool.material}
                          {currentLoc && !isHere ? ` · Taşınacak: ${currentLoc}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-zinc-300">
                      {formatGrams(spool.remainingGrams)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
