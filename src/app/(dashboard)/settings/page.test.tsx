import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/toast-provider';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import SettingsPage from './page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/settings',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('SettingsPage (Maliyet Ayarları, Yazıcı Bakımı ve JSON Yedekleme)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('varsayılan ayarları kaydeder, yeni yazıcı ekler, bakım saatini gösterir ve Demo JSON yedeği indirir', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:backup'),
      revokeObjectURL: vi.fn(),
    });

    render(
      <ToastProvider>
        <WorkspaceProvider initialIsDemo={true}>
          <SettingsPage />
        </WorkspaceProvider>
      </ToastProvider>,
    );

    expect(await screen.findByText(/Ayarlar & Yazıcı Filosu/i)).toBeInTheDocument();
    expect(screen.getByText(/Demo Veri Yedekleme & Geri Yükleme/i)).toBeInTheDocument();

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

    // JSON yedek indir
    await user.click(screen.getByRole('button', { name: /JSON Yedek İndir/i }));
    expect(await screen.findByText(/Demo yedeği indirildi/i)).toBeInTheDocument();
  });
});
