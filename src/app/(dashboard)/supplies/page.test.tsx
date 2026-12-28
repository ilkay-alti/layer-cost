import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import SuppliesPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/supplies',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('SuppliesPage (Donanım & Paketleme BOM Kataloğu)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('yeni BOM donanım kalemi ekler ve listeler', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <SuppliesPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Donanım & Paketleme \(BOM\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Yeni Kalem/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Kalem Adı/i), 'M4 Pirinç Somun');
    await user.click(within(dialog).getByRole('button', { name: /Kaydet/i }));

    await waitFor(() => {
      expect(screen.getByText('M4 Pirinç Somun')).toBeInTheDocument();
    });
  });
});
