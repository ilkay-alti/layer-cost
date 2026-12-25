'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Printer, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { SpoolDTO } from '@/lib/repository/types';
import { formatGrams } from '@/lib/format';
import { Button, Modal } from '@/components/ui/primitives';

export function QrLabelDialog({
  spools,
  open,
  onClose,
}: {
  spools: SpoolDTO[];
  open: boolean;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<'thermal' | 'a4'>('thermal');
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://layercost.app';

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={
          spools.length === 1
            ? 'QR Kodlu Makara Etiketi'
            : `${spools.length} Adet QR Etiket Yazdır`
        }
        description="Termal (50×30mm) veya A4 ızgara formatında yazdırabilirsiniz. Telefondan okutunca hızlı düşüm ekranı açılır."
        maxWidth="max-w-2xl"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={format === 'thermal' ? 'primary' : 'secondary'}
              onClick={() => setFormat('thermal')}
            >
              Termal (50×30 mm)
            </Button>
            <Button
              size="sm"
              variant={format === 'a4' ? 'primary' : 'secondary'}
              onClick={() => setFormat('a4')}
            >
              A4 Toplu Izgara
            </Button>
          </div>
          <Button size="sm" variant="primary" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            Yazdır
          </Button>
        </div>

        <div
          className={
            format === 'a4'
              ? 'grid max-h-[55vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2'
              : 'flex max-h-[55vh] flex-col items-center gap-3 overflow-y-auto'
          }
        >
          {spools.map((spool) => {
            const url = `${origin}/s/${spool.qrToken}`;
            return (
              <div
                key={spool.id}
                className="flex w-full max-w-sm items-center gap-3 rounded-xl border border-zinc-700 bg-white p-3 text-zinc-950"
              >
                <QRCodeSVG value={url} size={82} level="M" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-3 w-3 shrink-0 rounded-full border border-zinc-400"
                      style={{ backgroundColor: spool.colorHex }}
                    />
                    <span className="truncate text-xs font-bold uppercase tracking-wide">
                      {spool.material}
                    </span>
                  </div>
                  <p className="truncate text-sm font-semibold">{spool.name}</p>
                  <p className="text-xs text-zinc-600">{spool.brand}</p>
                  <p className="mt-1 font-mono text-[11px] font-medium text-zinc-800">
                    {formatGrams(spool.remainingGrams)} /{' '}
                    {formatGrams(spool.initialWeightGrams)}
                  </p>
                  <Link
                    href={`/s/${spool.qrToken}`}
                    onClick={onClose}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:underline"
                  >
                    <Smartphone className="h-3 w-3" />
                    QR Okutmayı Simüle Et
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Yazdırma için özel görünüm */}
      {open ? (
        <div className={format === 'thermal' ? 'print-only' : 'print-only qr-print-sheet-a4'}>
          {spools.map((spool) => {
            const url = `${origin}/s/${spool.qrToken}`;
            return (
              <div
                key={`print-${spool.id}`}
                className={
                  format === 'thermal'
                    ? 'qr-print-sheet-thermal flex items-center gap-2'
                    : 'qr-print-card flex items-center gap-2 rounded p-2'
                }
              >
                <QRCodeSVG value={url} size={68} level="M" />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="text-[10px] font-bold uppercase">{spool.material}</p>
                  <p className="truncate text-[11px] font-bold">{spool.name}</p>
                  <p className="text-[9px]">{spool.brand}</p>
                  <p className="mt-0.5 font-mono text-[9px]">{spool.qrToken}</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
