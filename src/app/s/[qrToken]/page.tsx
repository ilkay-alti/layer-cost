'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useWorkspace } from '@/hooks/use-workspace';
import type { PrinterDTO, SpoolDTO } from '@/lib/repository/types';
import { QrQuickDeduct } from '@/components/spools/qr-quick-deduct';
import { Button, Card } from '@/components/ui/primitives';

export default function QrSpoolMobilePage() {
  const params = useParams<{ qrToken: string }>();
  const { repo, isReady, notifyChanged } = useWorkspace();
  const [spool, setSpool] = useState<SpoolDTO | null>(null);
  const [printers, setPrinters] = useState<PrinterDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [foundSpool, printerList] = await Promise.all([
        repo.getSpoolByQr(params.qrToken),
        repo.listPrinters(),
      ]);
      setSpool(foundSpool);
      setPrinters(printerList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'QR kod bulunamadı.');
    }
  }, [repo, params.qrToken]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load]);

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Card className="p-6 text-center">
          <p className="text-sm text-red-300">{error}</p>
          <Link href="/spools" className="mt-4 inline-block">
            <Button variant="secondary" size="sm">
              Makara Stoğuna Dön
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!spool) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <Card className="h-72 animate-pulse bg-zinc-900/60" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b]">
      <QrQuickDeduct
        initialSpool={spool}
        printers={printers}
        onDeduct={async (grams, note) => {
          const res = await repo.qrQuickAction(spool.qrToken, {
            action: 'DEDUCT',
            grams,
            note,
          });
          notifyChanged();
          return res.spool;
        }}
        onWeighIn={async (grossScaleGrams, tareWeightGrams) => {
          const res = await repo.qrQuickAction(spool.qrToken, {
            action: 'WEIGH_IN',
            grossScaleGrams,
            tareWeightGrams,
          });
          notifyChanged();
          return res.spool;
        }}
        onMarkEmpty={async () => {
          const res = await repo.qrQuickAction(spool.qrToken, { action: 'MARK_EMPTY' });
          notifyChanged();
          return res.spool;
        }}
        onAssignAms={async (slotId) => {
          const res = await repo.qrQuickAction(spool.qrToken, { action: 'ASSIGN_AMS', slotId });
          if (res.printers) setPrinters(res.printers);
          notifyChanged();
        }}
      />
    </div>
  );
}
