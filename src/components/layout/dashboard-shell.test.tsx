import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import { DashboardShell } from './dashboard-shell';

const pushMock = vi.fn();
const signOutMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('next-auth/react', () => ({
  signOut: (...args: unknown[]) => signOutMock(...args),
}));

describe('DashboardShell (3 Modüllü Menü, Kullanıcı Oturumu, Ctrl+K ve QR Tarayıcı)', () => {
  beforeEach(() => {
    pushMock.mockReset();
    signOutMock.mockReset();
  });

  it('kullanıcı bilgisini gösterir, demo rozeti içermez, signOut çağırır ve modalları tembel açar', async () => {
    const user = userEvent.setup();
    render(
      <WorkspaceProvider repository={createInMemoryRepository()}>
        <DashboardShell user={{ name: 'Atölye Demir', email: 'demir@atolye.com' }}>
          <div>İçerik</div>
        </DashboardShell>
      </WorkspaceProvider>,
    );

    expect(screen.getByText('1. Üretim')).toBeInTheDocument();
    expect(screen.getByText('2. Depo')).toBeInTheDocument();
    expect(screen.getByText('3. Dağıtım')).toBeInTheDocument();
    expect(screen.getByText('Atölye Demir')).toBeInTheDocument();
    expect(screen.getByText('demir@atolye.com')).toBeInTheDocument();
    expect(screen.queryByText(/Demo Modu/i)).not.toBeInTheDocument();

    // Ctrl+K paleti
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(
      await screen.findByPlaceholderText(/Parça, makara, bayi, sayfa ara/i),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // QR Tarayıcı
    await user.click(screen.getByRole('button', { name: /QR Tara/i }));
    expect(await screen.findByText(/QR Kod Tarayıcı/i)).toBeInTheDocument();

    // Oturumu kapat
    await user.click(screen.getByRole('button', { name: /Oturumu Kapat/i }));
    expect(signOutMock).toHaveBeenCalledWith({ callbackUrl: '/login' });
  });

  it('emailVerified false ise isteğe bağlı doğrulama uyarısını gösterir, true ise gizler', () => {
    const { unmount } = render(
      <WorkspaceProvider repository={createInMemoryRepository()}>
        <DashboardShell user={{ name: 'Test', email: 'test@atolye.com', emailVerified: false }}>
          <div>İçerik</div>
        </DashboardShell>
      </WorkspaceProvider>,
    );
    expect(screen.getByText(/E-posta adresiniz henüz doğrulanmadı/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Doğrulama Bağlantısı Gönder/i }),
    ).toBeInTheDocument();
    unmount();

    render(
      <WorkspaceProvider repository={createInMemoryRepository()}>
        <DashboardShell user={{ name: 'Test', email: 'test@atolye.com', emailVerified: true }}>
          <div>İçerik</div>
        </DashboardShell>
      </WorkspaceProvider>,
    );
    expect(screen.queryByText(/E-posta adresiniz henüz doğrulanmadı/i)).not.toBeInTheDocument();
  });
});
