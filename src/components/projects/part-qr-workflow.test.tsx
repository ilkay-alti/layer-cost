import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { PartQrWorkflow } from './part-qr-workflow';
import { createInMemoryRepository } from '@/test/in-memory-repo';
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
  repo: ReturnType<typeof createInMemoryRepository>;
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
      onTransitionDelivery={async (deliveryId, input) => {
        await repo.transitionDelivery(deliveryId, input);
        await reload();
      }}
      onQuickPartnerSale={async (partnerId, projectId, agreedUnitPrice) => {
        await repo.recordPartnerSale(partnerId, {
          projectId,
          quantity: 1,
          agreedUnitPrice,
        });
        await reload();
      }}
    />
  );
}

describe('PartQrWorkflow (3 Aşamalı QR Akışı: Üretim / Dağıtım / Teslimat)', () => {
  it('Üretim sekmesinde baskıyı tamamlar, Teslimat sekmesinde yoldaki sevkiyatı teslim eder', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const repo = createInMemoryRepository();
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

    // 1. Üretim sekmesi varsayılan açık (aktif baskı var)
    expect(screen.getByTestId('active-job-card')).toBeInTheDocument();
    expect(screen.getByTestId('part-warehouse-stock')).toHaveTextContent('8 adet');

    await user.click(screen.getByRole('button', { name: /Tamamlandı \(\+2 Stoğa Ekle\)/i }));
    expect(await screen.findByTestId('part-warehouse-stock')).toHaveTextContent('10 adet');
    expect(await screen.findByTestId('new-job-card')).toBeInTheDocument();

    // 3. Teslimat sekmesine geç: yoldaki 2 adetlik sevkiyatı Teslim Edildi onayla -> bayi stoğu 3 -> 5
    await user.click(screen.getByRole('tab', { name: /Teslimat/i }));
    expect(await screen.findByTestId('active-deliveries-card')).toBeInTheDocument();
    expect(screen.getByTestId('part-partner-stock')).toHaveTextContent('Bayi: 3');

    await user.click(screen.getByRole('button', { name: /^Teslim Edildi$/i }));
    expect(await screen.findByTestId('part-partner-stock')).toHaveTextContent('Bayi: 5');
  });
});
