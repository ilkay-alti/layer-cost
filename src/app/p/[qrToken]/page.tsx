'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useWorkspace } from '@/hooks/use-workspace';
import type {
  PartQrPayloadDTO,
  SalesPartnerDTO,
  SpoolDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { PartQrWorkflow } from '@/components/projects/part-qr-workflow';
import { useToast } from '@/components/ui/toast-provider';
import { Button, Card } from '@/components/ui/primitives';

export default function PartQrMobilePage() {
  const params = useParams<{ qrToken: string }>();
  const { toast } = useToast();
  const { repo, isReady, notifyChanged } = useWorkspace();
  const [data, setData] = useState<{
    payload: PartQrPayloadDTO;
    partners: SalesPartnerDTO[];
    spools: SpoolDTO[];
    settings: UserSettingsDTO;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [payload, partners, spools, settings] = await Promise.all([
        repo.getProjectByQr(params.qrToken),
        repo.listPartners(),
        repo.listSpools(),
        repo.getSettings(),
      ]);
      setData({ payload, partners, spools, settings });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Parça QR bulunamadı.');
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
          <Link href="/projects" className="mt-4 inline-block">
            <Button variant="secondary" size="sm">
              Projelere Dön
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <Card className="h-80 animate-pulse bg-zinc-900/60" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b]">
      <PartQrWorkflow
        payload={data.payload}
        partners={data.partners}
        spools={data.spools}
        currency={data.settings.currency}
        onTransitionJob={async (jobId, input) => {
          await repo.transitionJob(jobId, input);
          notifyChanged();
          toast({ title: 'Baskı durumu güncellendi' });
          await load();
        }}
        onStartNewJob={async (input) => {
          await repo.createJob(input);
          notifyChanged();
          toast({ title: 'Yeni baskı başlatıldı' });
          await load();
        }}
        onAdjustStock={async (input) => {
          await repo.adjustProjectStock(data.payload.project.id, input);
          notifyChanged();
          toast({ title: 'Mamul stok güncellendi' });
          await load();
        }}
        onDeliverToPartner={async (partnerId, input) => {
          await repo.deliverToPartner(partnerId, input);
          notifyChanged();
          toast({ title: 'Sevkiyat kaydedildi' });
          await load();
        }}
        onTransitionDelivery={async (deliveryId, input) => {
          await repo.transitionDelivery(deliveryId, input);
          notifyChanged();
          toast({ title: 'Teslimat aşaması güncellendi' });
          await load();
        }}
        onQuickPartnerSale={async (partnerId, projectId, agreedUnitPrice) => {
          await repo.recordPartnerSale(partnerId, {
            projectId,
            quantity: 1,
            agreedUnitPrice,
            note: 'Parça QR ekranından hızlı satış bildirimi',
          });
          notifyChanged();
          toast({ title: 'Bayi satışı kaydedildi' });
          await load();
        }}
      />
    </div>
  );
}
