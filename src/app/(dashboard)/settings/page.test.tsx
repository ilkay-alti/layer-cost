import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import SettingsPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/settings',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('SettingsPage (Maliyet Ayarları ve Yazıcı Bakımı)', () => {
  it('varsayılan ayarları kaydeder, yeni yazıcı ekler ve Demo yedekleme kartı göstermez', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <WorkspaceProvider repository={createInMemoryRepository()}>
          <SettingsPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Ayarlar & Yazıcı Filosu/i)).toBeInTheDocument();
    expect(screen.queryByText(/Demo Veri Yedekleme/i)).not.toBeInTheDocument();

    // Ayarları kaydet
    await user.click(screen.getByRole('button', { name: /Ayarları Kaydet/i }));
    expect(await screen.findByText(/Ayarlar güncellendi/i)).toBeInTheDocument();

    // Yeni yazıcı ekle
    await user.click(screen.getByRole('button', { name: /Yazıcı Ekle/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Yazıcı Adı/i), 'Bambu Lab P1S Test');
    await user.click(within(dialog).getByRole('button', { name: /Yazıcıyı Kaydet/i }));

    await waitFor(() => {
      expect(screen.getByText('Bambu Lab P1S Test')).toBeInTheDocument();
    });
  });
});
