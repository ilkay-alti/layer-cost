'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Printer, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { ProjectDTO } from '@/lib/repository/types';
import { Button, Modal } from '@/components/ui/primitives';

export function PartQrLabelDialog({
  projects,
  open,
  onClose,
}: {
  projects: ProjectDTO[];
  open: boolean;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<'thermal' | 'a4'>('thermal');
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://layercost.app';

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={
          projects.length === 1
            ? 'Parça / Üretim QR Etiketi'
            : `${projects.length} Adet Parça QR Etiketi Yazdır`
        }
        description="Kutuya, rafa veya yazıcı tablası yanına yapıştırın. Telefondan okutunca aktif baskıyı ilerletme ve mamul stok ekranı açılır."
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
          <Button size="sm" variant="primary" onClick={() => window.print()}>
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
          {projects.map((project) => {
            const url = `${origin}/p/${project.qrToken}`;
            return (
              <div
                key={project.id}
                className="flex w-full max-w-sm items-center gap-3 rounded-xl border border-zinc-700 bg-white p-3 text-zinc-950"
              >
                <QRCodeSVG value={url} size={82} level="M" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-400">
                      {project.sku ?? 'SKU'}
                    </span>
                    <span className="text-[11px] font-medium text-zinc-600">
                      Stok: {project.warehouseStockQty} ad.
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-bold">{project.name}</p>
                  <p className="font-mono text-[10px] text-zinc-500">{project.qrToken}</p>
                  <Link
                    href={`/p/${project.qrToken}`}
                    onClick={onClose}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline"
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

      {open ? (
        <div className={format === 'thermal' ? 'print-only' : 'print-only qr-print-sheet-a4'}>
          {projects.map((project) => {
            const url = `${origin}/p/${project.qrToken}`;
            return (
              <div
                key={`part-print-${project.id}`}
                className={
                  format === 'thermal'
                    ? 'qr-print-sheet-thermal flex items-center gap-2'
                    : 'qr-print-card flex items-center gap-2 rounded p-2'
                }
              >
                <QRCodeSVG value={url} size={68} level="M" />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="font-mono text-[9px] font-bold">{project.sku ?? 'PARÇA'}</p>
                  <p className="truncate text-[11px] font-bold">{project.name}</p>
                  <p className="mt-0.5 font-mono text-[9px]">{project.qrToken}</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
