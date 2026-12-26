import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import LoginPage from './login/page';
import RegisterPage from './register/page';

const { pushMock, refreshMock, signInMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  refreshMock: vi.fn(),
  signInMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/login',
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('next-auth/react', () => ({
  signIn: (...args: unknown[]) => signInMock(...args),
}));

describe('Auth Sayfaları (LoginPage & RegisterPage)', () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    signInMock.mockReset();
    document.cookie = 'layercost_demo=; path=/; max-age=0';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('LoginPage hatalı girişte Türkçe uyarı gösterir, başarılı girişte ve Demo butonunda yönlendirir', async () => {
    const user = userEvent.setup();
    render(
      <WorkspaceProvider initialIsDemo={false}>
        <LoginPage />
      </WorkspaceProvider>,
    );

    // Hatalı giriş
    signInMock.mockResolvedValueOnce({ error: 'CredentialsSignin' });
    await user.type(screen.getByLabelText('E-posta'), 'yanlis@atolye.com');
    await user.type(screen.getByLabelText('Şifre'), 'yanlis123');
    await user.click(screen.getByRole('button', { name: /^Giriş Yap$/i }));
    expect(await screen.findByText(/E-posta veya şifre hatalı/i)).toBeInTheDocument();

    // Başarılı giriş
    signInMock.mockResolvedValueOnce({ ok: true, error: null });
    await user.click(screen.getByRole('button', { name: /^Giriş Yap$/i }));
    expect(pushMock).toHaveBeenCalledWith('/dashboard');
    expect(refreshMock).toHaveBeenCalledTimes(1);

    // Tek tık demo
    await user.click(screen.getByRole('button', { name: /Tek Tıkla Demo Modunda İncele/i }));
    expect(document.cookie).toContain('layercost_demo=1');
  });

  it('RegisterPage sunucu hatasını gösterir ve başarılı kayıtta /login sayfasına yönlendirir', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    render(
      <WorkspaceProvider initialIsDemo={false}>
        <RegisterPage />
      </WorkspaceProvider>,
    );

    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Bu e-posta adresi zaten kayıtlı.' }),
    });
    await user.type(screen.getByLabelText(/Ad Soyad/i), 'Test Atölye');
    await user.type(screen.getByLabelText('E-posta'), 'var@atolye.com');
    await user.type(screen.getByLabelText('Şifre'), 'gucluSifre123');
    await user.click(screen.getByRole('button', { name: /Kayıt Ol/i }));
    expect(await screen.findByText(/Bu e-posta adresi zaten kayıtlı/i)).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: { id: 'u1' } }),
    });
    await user.click(screen.getByRole('button', { name: /Kayıt Ol/i }));
    expect(pushMock).toHaveBeenCalledWith('/login');
  });
});
