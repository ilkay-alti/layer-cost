import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import WarehouseHubPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/warehouse',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('WarehouseHubPage (Operasyonel Depo Merkezi)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mamul + hammadde stoklarını yükler, hızlı +1 mamul artışı, doğrudan satış ve -25g makara düşümünü işler', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <WarehouseHubPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    // Depo Merkezi yüklendi ve demo parça göründü (proj-organizer başlangıçta 8 adet)
    const qtyEl = await screen.findByTestId('part-qty-proj-organizer');
    expect(qtyEl).toHaveTextContent('8 ad.');

    // Hızlı +1 stok artır
    await user.click(
      screen.getByRole('button', { name: /Çok Renkli Masa Organizeri stok artır/i }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('part-qty-proj-organizer')).toHaveTextContent('9 ad.');
    });

    // Doğrudan satış modalını açıp 2 adet sat -> 7 ad. kalmalı
    const row = screen.getByTestId('part-qty-proj-organizer').closest('div.flex-wrap');
    expect(row).not.toBeNull();
    await user.click(within(row as HTMLElement).getByRole('button', { name: /^Satış$/i }));
    const dialog = await screen.findByRole('dialog');
    const qtyInput = within(dialog).getByLabelText(/Satılan Adet/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(within(dialog).getByRole('button', { name: /Satışı Onayla/i }));

    await waitFor(() => {
      expect(screen.getByTestId('part-qty-proj-organizer')).toHaveTextContent('7 ad.');
    });

    // Hammadde makara hızlı -25g düşümü (spool-pla-charcoal başlangıçta 740 g -> 715 g)
    const spoolBefore = screen.getByTestId('spool-grams-spool-pla-charcoal').textContent;
    expect(spoolBefore).toContain('740');
    await user.click(screen.getByRole('button', { name: /PLA Matte Kömür 25g düş/i }));
    await waitFor(() => {
      expect(screen.getByTestId('spool-grams-spool-pla-charcoal').textContent).toContain('715');
    });

    // Kritik makaralar için Filament Tedarik & Sipariş Listesi görünmeli
    expect(screen.getByTestId('reorder-plan-card')).toHaveTextContent(
      /Filament Tedarik & Sipariş Listesi/i,
    );
  });
});
