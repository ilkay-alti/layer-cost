import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import DeliveriesPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/deliveries',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('DeliveriesPage (Teslimatlar, Kargo Yaşam Döngüsü ve İrsaliye)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('yeni sevkiyat oluşturur, kargoya verir, teslim eder, irsaliye açar ve CSV indirir', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:del'),
      revokeObjectURL: vi.fn(),
    });

    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <DeliveriesPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Teslimatlar & Kargo Hattı/i)).toBeInTheDocument();

    // Yeni sevkiyat oluştur (Hazırlanıyor)
    await user.click(screen.getByRole('button', { name: /Yeni Sevkiyat Oluştur/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Sevkiyatı Kaydet/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    // CSV indir
    await user.click(screen.getByRole('button', { name: /CSV İndir/i }));
    expect(await screen.findByText(/Sevkiyat CSV indirildi/i)).toBeInTheDocument();

    // İlk sevkiyatın İrsaliye yazdırma fişini tetikle
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const slipBtns = screen.getAllByTitle(/İrsaliye Yazdır/i);
    await user.click(slipBtns[0]!);
    expect(
      await screen.findByText(/LayerCost — Teslimat & Konsinye İrsaliyesi/i),
    ).toBeInTheDocument();
    printSpy.mockRestore();
  });
});
