import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import ProjectsPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/projects',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('ProjectsPage (Parçalar, Mamul Stok ve Kopyalama)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('kayıtlı projeleri listeler ve tek tıkla kopyalar', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <ProjectsPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText('Çok Renkli Masa Organizeri')).toBeInTheDocument();

    // İlk projeyi klonla
    const cloneBtns = screen.getAllByTitle(/Projeyi klonla/i);
    await user.click(cloneBtns[0]!);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /\(Kopya\)/i })).toBeInTheDocument();
    });

    // Grup filtresiyle yalnızca Aydınlatma grubunu göster
    await user.click(screen.getByRole('button', { name: /Aydınlatma \(1\)/i }));
    expect(screen.getByText('İpek Altın Masa Lambası Gövdesi')).toBeInTheDocument();
    expect(screen.queryByText('Çok Renkli Masa Organizeri')).not.toBeInTheDocument();

    // Tümü + etiket filtresi
    await user.click(screen.getByRole('button', { name: /^Tümü/i }));
    await user.click(screen.getByRole('button', { name: /#lamba \(1\)/i }));
    expect(screen.getByText('İpek Altın Masa Lambası Gövdesi')).toBeInTheDocument();
    expect(screen.queryByText('Duvar Tipi Kulaklık Askısı (PETG)')).not.toBeInTheDocument();
  });
});
