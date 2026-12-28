import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import FinancePage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/finance',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('FinancePage (Finansal Kâr-Zarar ve Nakit Akışı)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('P&L KPI kartlarını, parça/bayi tablolarını gösterir, tarih filtresi değiştirir ve CSV indirir', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:pnl'),
      revokeObjectURL: vi.fn(),
    });

    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <FinancePage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Finansal Kâr-Zarar & Nakit Akışı/i)).toBeInTheDocument();
    expect(screen.getByText('Toplam Gelir')).toBeInTheDocument();
    expect(screen.getByText('COGS + Fire Zararı')).toBeInTheDocument();
    expect(screen.getByText('En Kârlı Parçalar')).toBeInTheDocument();
    expect(screen.getByText(/Satış Noktası \(Bayi\) Performansı/i)).toBeInTheDocument();

    // Dönem filtresini Tüm Zamanlar yap
    await user.click(screen.getByRole('button', { name: 'Tüm Zamanlar' }));
    expect(screen.getByText('Kadıköy Hobi & Tasarım Kafe')).toBeInTheDocument();

    // P&L CSV İndir -> bildirim çıkmalı
    await user.click(screen.getByRole('button', { name: /P&L CSV İndir/i }));
    expect(await screen.findByText(/Finans P&L raporu indirildi/i)).toBeInTheDocument();
  });
});
