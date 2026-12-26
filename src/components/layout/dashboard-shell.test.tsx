import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { DashboardShell } from './dashboard-shell';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: pushMock }),
}));

describe('DashboardShell (3 Modüllü Menü, Ctrl+K ve QR Tarayıcı)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    pushMock.mockReset();
  });

  it('Üretim · Depo · Dağıtım gruplarını gösterir, Ctrl+K paletini ve QR Tarayıcıyı tembel açar', async () => {
    const user = userEvent.setup();
    render(
      <WorkspaceProvider initialIsDemo={true}>
        <DashboardShell>
          <div>İçerik</div>
        </DashboardShell>
      </WorkspaceProvider>,
    );

    expect(screen.getByText('1. Üretim')).toBeInTheDocument();
    expect(screen.getByText('2. Depo')).toBeInTheDocument();
    expect(screen.getByText('3. Dağıtım')).toBeInTheDocument();
    expect(screen.getByText('Depo Merkezi')).toBeInTheDocument();
    expect(screen.getByText('Finans & Kâr-Zarar')).toBeInTheDocument();
    expect(screen.getByText('Demo Modu')).toBeInTheDocument();

    // Ctrl+K basınca tembel yüklenen CommandPalette açılmalı
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(
      await screen.findByPlaceholderText(/Parça, makara, bayi, sayfa ara/i),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // QR Tara butonuna basınca tembel yüklenen QrScannerModal açılmalı
    await user.click(screen.getByRole('button', { name: /QR Tara/i }));
    expect(await screen.findByText(/QR Kod Tarayıcı/i)).toBeInTheDocument();
  });
});
