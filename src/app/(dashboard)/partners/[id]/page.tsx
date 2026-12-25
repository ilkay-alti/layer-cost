'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useWorkspace } from '@/hooks/use-workspace';
import type { PartnerDetailDTO, ProjectDTO, UserSettingsDTO } from '@/lib/repository/types';
import { PartnerDetailView } from '@/components/partners/partner-detail-view';
import { Button, Card } from '@/components/ui/primitives';

export default function PartnerDetailPage() {
  const params = useParams<{ id: string }>();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [data, setData] = useState<{
    detail: PartnerDetailDTO;
    projects: ProjectDTO[];
    settings: UserSettingsDTO;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [detail, projects, settings] = await Promise.all([
        repo.getPartnerDetail(params.id),
        repo.listProjects(),
        repo.getSettings(),
      ]);
      setData({ detail, projects, settings });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satış noktası bulunamadı.');
    }
  }, [repo, params.id]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  if (error) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <Link href="/partners" className="mt-4 inline-block">
          <Button variant="secondary" size="sm">
            Satış Noktalarına Dön
          </Button>
        </Link>
      </Card>
    );
  }

  if (!data) {
    return <Card className="h-80 animate-pulse bg-zinc-900/60" />;
  }

  return (
    <PartnerDetailView
      detail={data.detail}
      projects={data.projects}
      currency={data.settings.currency}
      onDeliver={async (input) => {
        await repo.deliverToPartner(data.detail.partner.id, input);
        notifyChanged();
        await load();
      }}
      onRecordSale={async (input) => {
        await repo.recordPartnerSale(data.detail.partner.id, input);
        notifyChanged();
        await load();
      }}
      onReturnStock={async (input) => {
        await repo.returnFromPartner(data.detail.partner.id, input);
        notifyChanged();
        await load();
      }}
      onRecordPayment={async (input) => {
        await repo.recordPartnerPayment(data.detail.partner.id, input);
        notifyChanged();
        await load();
      }}
    />
  );
}
