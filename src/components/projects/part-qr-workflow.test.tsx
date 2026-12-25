import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { PartQrWorkflow } from './part-qr-workflow';
import { createDemoRepository } from '@/lib/repository/demo-repo';
import type { PartQrPayloadDTO, SalesPartnerDTO, SpoolDTO } from '@/lib/repository/types';

function WorkflowHarness({
  initialPayload,
  partners,
  spools,
  repo,
}: {
  initialPayload: PartQrPayloadDTO;
  partners: SalesPartnerDTO[];
  spools: SpoolDTO[];
  repo: ReturnType<typeof createDemoRepository>;
}) {
  const [payload, setPayload] = useState(initialPayload);
  const reload = async () => {
    setPayload(await repo.getProjectByQr(initialPayload.project.qrToken));
  };

  return (
    <PartQrWorkflow
      payload={payload}
      partners={partners}
      spools={spools}
      currency="TRY"
      onTransitionJob={async (jobId, input) => {
        await repo.transitionJob(jobId, input);
        await reload();
      }}
      onStartNewJob={async (input) => {
        await repo.createJob(input);
        await reload();
      }}
      onAdjustStock={async (input) => {
        await repo.adjustProjectStock(payload.project.id, input);
        await reload();
      }}
      onDeliverToPartner={async (partnerId, input) => {
        await repo.deliverToPartner(partnerId, input);
        await reload();
      }}
    />
  );
}

describe('PartQrWorkflow (Parça QR ile Üretim İlerletme)', () => {
  it('aktif PRINTING baskıyı QR ekranından tamamlayınca mamul stoğu artırır ve yeni baskı kartına geçer', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const repo = createDemoRepository();
    const [payload, partners, spools] = await Promise.all([
      repo.getProjectByQr('LC-PART-ORG-01'),
      repo.listPartners(),
      repo.listSpools(),
    ]);

    render(
      <WorkflowHarness
        initialPayload={payload}
        partners={partners}
        spools={spools}
        repo={repo}
      />,
    );

    expect(screen.getByTestId('active-job-card')).toBeInTheDocument();
    expect(screen.getByTestId('part-warehouse-stock')).toHaveTextContent('8 adet');

    // Aktif 2 adetlik baskıyı tamamla -> stok 8 -> 10 olmalı
    await user.click(screen.getByRole('button', { name: /Tamamlandı \(\+2 Stoğa Ekle\)/i }));
    expect(await screen.findByTestId('part-warehouse-stock')).toHaveTextContent('10 adet');
    expect(await screen.findByTestId('new-job-card')).toBeInTheDocument();

    // Yeni baskı başlat -> aktif kart tekrar görünmeli
    await user.click(screen.getByRole('button', { name: /Baskıyı Başlat/i }));
    expect(await screen.findByTestId('active-job-card')).toBeInTheDocument();
  });
});
