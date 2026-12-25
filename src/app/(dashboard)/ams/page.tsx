'use client';

import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '@/hooks/use-workspace';
import type { PrinterDTO, SpoolDTO } from '@/lib/repository/types';
import { VirtualAmsBoard } from '@/components/ams/virtual-ams-board';
import { useToast } from '@/components/ui/toast-provider';
import { Card } from '@/components/ui/primitives';

export default function AmsPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [printers, setPrinters] = useState<PrinterDTO[]>([]);
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [printerList, spoolList] = await Promise.all([
        repo.listPrinters(),
        repo.listSpools(),
      ]);
      setPrinters(printerList);
      setSpools(spoolList);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const handleAssign = async (slotId: string, spoolId: string | null) => {
    const updatedPrinters = await repo.assignAmsSlot(slotId, spoolId);
    setPrinters(updatedPrinters);
    notifyChanged();
    toast({
      title: spoolId ? 'Makara slota takıldı' : 'Slot boşaltıldı',
      tone: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Sanal AMS</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Yazıcılarınızda takılı makaraları görsel slotlarla yönetin. Bir makara aynı anda
          yalnızca tek bir slotta bulunabilir.
        </p>
      </div>

      {loading ? (
        <Card className="h-64 animate-pulse bg-zinc-900/60" />
      ) : (
        <VirtualAmsBoard printers={printers} spools={spools} onAssign={handleAssign} />
      )}
    </div>
  );
}
