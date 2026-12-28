import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { PartnerDetailView } from './partner-detail-view';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import type { PartnerDetailDTO, ProjectDTO } from '@/lib/repository/types';

function PartnerHarness({
  initialDetail,
  initialProjects,
  repo,
}: {
  initialDetail: PartnerDetailDTO;
  initialProjects: ProjectDTO[];
  repo: ReturnType<typeof createInMemoryRepository>;
}) {
  const [detail, setDetail] = useState(initialDetail);
  const [projects, setProjects] = useState(initialProjects);

  const sync = async (next: PartnerDetailDTO) => {
    setDetail(next);
    setProjects(await repo.listProjects());
  };

  return (
    <PartnerDetailView
      detail={detail}
      projects={projects}
      currency="TRY"
      onDeliver={async (input) => sync(await repo.deliverToPartner(detail.partner.id, input))}
      onRecordSale={async (input) =>
        sync(await repo.recordPartnerSale(detail.partner.id, input))
      }
      onReturnStock={async (input) =>
        sync(await repo.returnFromPartner(detail.partner.id, input))
      }
      onRecordPayment={async (input) =>
        sync(await repo.recordPartnerPayment(detail.partner.id, input))
      }
    />
  );
}

describe('PartnerDetailView (Konsinye Satış Bildirimi & Ödeme Tahsilatı)', () => {
  it('satış bildirimiyle bekleyen alacağı artırır, tahsilatla sıfırlar', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const repo = createInMemoryRepository();
    const [detail, projects] = await Promise.all([
      repo.getPartnerDetail('partner-kadikoy'),
      repo.listProjects(),
    ]);

    render(<PartnerHarness initialDetail={detail} initialProjects={projects} repo={repo} />);

    // Seed başlangıcı: Kadıköy Kafe -> 3 adet stok, 920 TL bekleyen alacak
    expect(screen.getByTestId('partner-stock-qty')).toHaveTextContent('3 adet');
    expect(screen.getByTestId('partner-pending-receivable')).toHaveTextContent('920,00');

    // 1 adet satış bildir (+640 TL -> 1560 TL bekleyen alacak, 2 adet stok)
    await user.click(screen.getByRole('button', { name: /^Satış Bildir$/i }));
    const saleDialog = screen.getByRole('dialog');
    await user.click(within(saleDialog).getByRole('button', { name: /Satışı Kaydet/i }));

    expect(await screen.findByTestId('partner-stock-qty')).toHaveTextContent('2 adet');
    expect(screen.getByTestId('partner-pending-receivable')).toHaveTextContent('1.560,00');

    // Kalan alacağın tamamını (1560 TL) tahsil et -> bekleyen alacak 0,00 TL olmalı
    await user.click(screen.getByRole('button', { name: /Ödeme Tahsil Et/i }));
    const payDialog = screen.getByRole('dialog');
    await user.click(within(payDialog).getByRole('button', { name: /Ödemeyi Kaydet/i }));

    expect(await screen.findByTestId('partner-pending-receivable')).toHaveTextContent('0,00');
  });
});
