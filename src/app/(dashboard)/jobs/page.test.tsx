import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import JobsPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/jobs',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('JobsPage (Baskı Geçmişi, Filtreleme ve Stok İadesi)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('durum sekmesi ve metin aramasıyla baskıları filtreler, tamamlanan baskıyı geri alır', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <JobsPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Baskı Geçmişi & İş Emirleri/i)).toBeInTheDocument();

    // Sadece Başarısız sekmesini filtrele
    await user.click(screen.getByRole('button', { name: /^Başarısız$/i }));
    const rowsAfterFail = screen.getAllByRole('row');
    expect(rowsAfterFail.length).toBeGreaterThanOrEqual(2);

    // Tümü sekmesine dön ve arama yap
    await user.click(screen.getByRole('button', { name: /^Tümü/i }));
    const searchInput = screen.getByPlaceholderText(/Baskı başlığı, makara veya not ara/i);
    await user.type(searchInput, 'OlmayanBaskiXYZ');
    expect(
      screen.getByText(/Seçili filtreye uygun baskı kaydı bulunamadı/i),
    ).toBeInTheDocument();

    await user.clear(searchInput);

    // Tamamlanan bir baskıyı geri al
    const revertBtns = screen.getAllByRole('button', { name: /Geri Al/i });
    const countBefore = revertBtns.length;
    await user.click(revertBtns[0]!);

    await waitFor(() => {
      expect(screen.getAllByText(/^Geri Alındı$/i).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryAllByRole('button', { name: /Geri Al/i }).length).toBe(countBefore - 1);
  });
});
