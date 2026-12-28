import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import PartnersPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/partners',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('PartnersPage (Satış Noktaları, Yeni Bayi ve CSV)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mevcut bayileri gösterir, yeni konsinye bayi ekler ve CSV indirir', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:partners'),
      revokeObjectURL: vi.fn(),
    });

    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <PartnersPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText('Kadıköy Hobi & Tasarım Kafe')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Yeni Satış Noktası/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Mağaza \/ Bayi Adı/i), 'Moda Kitap & Kafe');
    await user.click(within(dialog).getByRole('button', { name: /Kaydet/i }));

    await waitFor(() => {
      expect(screen.getByText('Moda Kitap & Kafe')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /CSV İndir/i }));
    expect(await screen.findByText(/Satış noktaları CSV indirildi/i)).toBeInTheDocument();
  });
});
