import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from './login/page';
import RegisterPage from './register/page';
import VerifyEmailPage from './verify-email/page';
import ForgotPasswordPage from './forgot-password/page';
import ResetPasswordPage from './reset-password/page';

const { pushMock, refreshMock, signInMock, searchParamsMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  refreshMock: vi.fn(),
  signInMock: vi.fn(),
  searchParamsMock: { current: new URLSearchParams() },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/login',
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
  useSearchParams: () => searchParamsMock.current,
}));

vi.mock('next-auth/react', () => ({
  signIn: (...args: unknown[]) => signInMock(...args),
}));

describe('Gerçek Auth Sayfaları', () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    signInMock.mockReset();
    searchParamsMock.current = new URLSearchParams();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('LoginPage verified banner gösterir, email_not_verified uyarısı ve tekrar gönderim sunar', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Yeni doğrulama bağlantısı gönderildi.' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    searchParamsMock.current = new URLSearchParams(
      'registered=1&verified=1&callbackUrl=//evil.com',
    );

    render(<LoginPage />);

    expect(screen.getByText(/Hesabınız oluşturuldu/i)).toBeInTheDocument();
    expect(screen.getByText(/E-posta adresiniz doğrulandı/i)).toBeInTheDocument();
    expect(screen.queryByText(/Demo/i)).not.toBeInTheDocument();

    signInMock.mockResolvedValueOnce({
      error: 'CredentialsSignin',
      code: 'email_not_verified',
    });
    await user.type(screen.getByLabelText('E-posta'), 'bekleyen@atolye.com');
    await user.type(screen.getByLabelText('Şifre'), 'GucluSifre123');
    await user.click(screen.getByRole('button', { name: /^Giriş Yap$/i }));

    expect(
      await screen.findByText(/önce e-posta adresinizi doğrulamanız/i),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /Doğrulama E-postasını Tekrar Gönder/i }),
    );
    expect(
      await screen.findByText(/Yeni doğrulama bağlantısı gönderildi/i),
    ).toBeInTheDocument();

    // Open Redirect koruması: //evil.com yerine /dashboard
    signInMock.mockResolvedValueOnce({ ok: true, error: null });
    await user.click(screen.getByRole('button', { name: /^Giriş Yap$/i }));
    expect(pushMock).toHaveBeenCalledWith('/dashboard');
  });

  it('RegisterPage isteğe bağlı modda /login?registered=1 sayfasına yönlendirir, zorunlu modda doğrulama ekranı gösterir', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: 'u1' },
          requiresEmailVerification: false,
          emailSent: true,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user: { id: 'u2' },
          requiresEmailVerification: true,
          emailSent: true,
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(<RegisterPage />);
    expect(screen.queryByText(/Demo/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/Ad Soyad/i), 'Atölye Test');
    await user.type(screen.getByLabelText('E-posta'), 'yeni@atolye.com');
    await user.type(screen.getByLabelText(/^Şifre$/i), 'GucluSifre123');
    await user.type(screen.getByLabelText(/Şifre Tekrarı/i), 'FarkliSifre123');
    await user.click(screen.getByRole('button', { name: /Kayıt Ol/i }));
    expect(await screen.findByText(/eşleşmiyor/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/Şifre Tekrarı/i));
    await user.type(screen.getByLabelText(/Şifre Tekrarı/i), 'GucluSifre123');
    await user.click(screen.getByRole('button', { name: /Kayıt Ol/i }));
    expect(pushMock).toHaveBeenCalledWith('/login?registered=1');
    unmount();

    render(<RegisterPage />);
    await user.type(screen.getByLabelText(/Ad Soyad/i), 'Atölye Zorunlu');
    await user.type(screen.getByLabelText('E-posta'), 'zorunlu@atolye.com');
    await user.type(screen.getByLabelText(/^Şifre$/i), 'GucluSifre123');
    await user.type(screen.getByLabelText(/Şifre Tekrarı/i), 'GucluSifre123');
    await user.click(screen.getByRole('button', { name: /Kayıt Ol/i }));
    expect(await screen.findByText(/E-postanızı Doğrulayın/i)).toBeInTheDocument();
  });

  it('VerifyEmailPage token varsa otomatik POST doğrular ve başarı ekranını gösterir', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'E-posta adresiniz başarıyla doğrulandı.' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    searchParamsMock.current = new URLSearchParams('token=valid-token-1234567890');

    render(<VerifyEmailPage />);
    await waitFor(() => {
      expect(screen.getByText(/E-posta adresiniz başarıyla doğrulandı/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ForgotPasswordPage ve ResetPasswordPage akışlarını tamamlar', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Şifre sıfırlama bağlantısı gönderildi.' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Şifreniz güncellendi.' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText('E-posta'), 'ali@atolye.com');
    await user.click(screen.getByRole('button', { name: /Sıfırlama Bağlantısı Gönder/i }));
    expect(
      await screen.findByText(/Şifre sıfırlama bağlantısı gönderildi/i),
    ).toBeInTheDocument();
    unmount();

    searchParamsMock.current = new URLSearchParams('token=reset-token-1234567890');
    render(<ResetPasswordPage />);
    await user.type(screen.getByLabelText(/^Yeni Şifre$/i), 'YeniSifre1234');
    await user.type(screen.getByLabelText(/Yeni Şifre Tekrarı/i), 'YeniSifre1234');
    await user.click(screen.getByRole('button', { name: /Şifremi Güncelle/i }));
    expect(await screen.findByText(/Şifreniz başarıyla güncellendi/i)).toBeInTheDocument();
  });
});
