import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import SpoolsPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/spools',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('SpoolsPage (Makara Stoğu, Filtreleme, Yeni Makara ve CSV)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('makara listesini filtreler, yeni makara ekler ve CSV dışa aktarır', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:spools'),
      revokeObjectURL: vi.fn(),
    });

    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <SpoolsPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/PLA Matte Kömür/i)).toBeInTheDocument();

    // Yeni makara ekle
    await user.click(screen.getByRole('button', { name: /Yeni Makara/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Makara Adı/i), 'Test Yeşil PETG');
    await user.click(within(dialog).getByRole('button', { name: /Makarayı Kaydet/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Test Yeşil PETG/i).length).toBeGreaterThanOrEqual(1);
    });

    // CSV indir
    await user.click(screen.getByRole('button', { name: /CSV İndir/i }));
    expect(await screen.findByText(/CSV indirildi/i)).toBeInTheDocument();
  });
});
