import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '@/lib/password';

const userFindUniqueMock = vi.fn();
const userUpdateMock = vi.fn();
const authTokenUpdateMock = vi.fn();
const authTokenDeleteManyMock = vi.fn();
const sessionDeleteManyMock = vi.fn();
const findValidAuthTokenMock = vi.fn();
const issueAuthTokenMock = vi.fn();
const sendVerificationEmailMock = vi.fn();
const sendPasswordResetEmailMock = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
      update: (...args: unknown[]) => userUpdateMock(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        user: { update: (...args: unknown[]) => userUpdateMock(...args) },
        authToken: {
          update: (...args: unknown[]) => authTokenUpdateMock(...args),
          deleteMany: (...args: unknown[]) => authTokenDeleteManyMock(...args),
        },
        session: { deleteMany: (...args: unknown[]) => sessionDeleteManyMock(...args) },
      }),
  },
}));

vi.mock('@/lib/auth/auth-tokens', () => ({
  findValidAuthToken: (...args: unknown[]) => findValidAuthTokenMock(...args),
  issueAuthToken: (...args: unknown[]) => issueAuthTokenMock(...args),
}));

vi.mock('@/lib/email/mailer', () => ({
  getAppBaseUrl: () => 'http://localhost:3000',
  sendVerificationEmail: (...args: unknown[]) => sendVerificationEmailMock(...args),
  sendPasswordResetEmail: (...args: unknown[]) => sendPasswordResetEmailMock(...args),
}));

import { POST as verifyEmailPost } from './verify-email/route';
import { POST as resendVerificationPost } from './resend-verification/route';
import { POST as forgotPasswordPost } from './forgot-password/route';
import { POST as resetPasswordPost } from './reset-password/route';

function makePost(path: string, body: unknown, ip = '203.0.113.10') {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

describe('Auth akış API rotaları', () => {
  afterEach(() => {
    userFindUniqueMock.mockReset();
    userUpdateMock.mockReset();
    authTokenUpdateMock.mockReset();
    authTokenDeleteManyMock.mockReset();
    sessionDeleteManyMock.mockReset();
    findValidAuthTokenMock.mockReset();
    issueAuthTokenMock.mockReset();
    sendVerificationEmailMock.mockReset();
    sendPasswordResetEmailMock.mockReset();
  });

  it('POST /api/auth/verify-email geçersiz token için 400, geçerli token için emailVerified set eder', async () => {
    findValidAuthTokenMock.mockResolvedValueOnce(null);
    const bad = await verifyEmailPost(
      makePost('/api/auth/verify-email', { token: 'invalid-token-1234567890' }),
    );
    expect(bad.status).toBe(400);

    findValidAuthTokenMock.mockResolvedValueOnce({
      id: 'tok-v1',
      userId: 'u-1',
      user: { id: 'u-1', email: 'a@b.com', name: 'Ali', emailVerified: null },
    });
    const ok = await verifyEmailPost(
      makePost('/api/auth/verify-email', { token: 'valid-token-1234567890' }),
    );
    expect(ok.status).toBe(200);
    expect(userUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u-1' },
        data: { emailVerified: expect.any(Date) },
      }),
    );
    expect(authTokenUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'tok-v1' },
        data: { usedAt: expect.any(Date) },
      }),
    );
    expect(authTokenDeleteManyMock).toHaveBeenCalled();
  });

  it('POST /api/auth/resend-verification kullanıcı yoksa bile anti-enumeration 200 döner', async () => {
    userFindUniqueMock.mockResolvedValueOnce(null);
    const r1 = await resendVerificationPost(
      makePost('/api/auth/resend-verification', { email: 'yok@atolye.com' }, '198.51.100.1'),
    );
    expect(r1.status).toBe(200);
    expect(sendVerificationEmailMock).not.toHaveBeenCalled();

    userFindUniqueMock.mockResolvedValueOnce({
      id: 'u-unv',
      email: 'unv@atolye.com',
      name: 'Veli',
      emailVerified: null,
    });
    issueAuthTokenMock.mockResolvedValueOnce({ rawToken: 'new-verify-tok-123456' });
    const r2 = await resendVerificationPost(
      makePost('/api/auth/resend-verification', { email: 'unv@atolye.com' }, '198.51.100.2'),
    );
    expect(r2.status).toBe(200);
    expect(sendVerificationEmailMock).toHaveBeenCalledTimes(1);
  });

  it('POST /api/auth/forgot-password anti-enumeration 200 ve IP rate limit 429 uygular', async () => {
    userFindUniqueMock.mockResolvedValueOnce({
      id: 'u-f1',
      email: 'var@atolye.com',
      name: 'Selin',
    });
    issueAuthTokenMock.mockResolvedValueOnce({ rawToken: 'reset-tok-123456' });
    const ok = await forgotPasswordPost(
      makePost('/api/auth/forgot-password', { email: 'var@atolye.com' }, '198.51.100.50'),
    );
    expect(ok.status).toBe(200);
    expect(sendPasswordResetEmailMock).toHaveBeenCalledTimes(1);

    // Rate limit
    for (let i = 0; i < 5; i++) {
      userFindUniqueMock.mockResolvedValueOnce(null);
      await forgotPasswordPost(
        makePost('/api/auth/forgot-password', { email: `x${i}@atolye.com` }, '198.51.100.99'),
      );
    }
    const blocked = await forgotPasswordPost(
      makePost('/api/auth/forgot-password', { email: 'z@atolye.com' }, '198.51.100.99'),
    );
    expect(blocked.status).toBe(429);
  });

  it('POST /api/auth/reset-password şifreyi günceller, tokenı tüketir ve DB oturumlarını siler', async () => {
    findValidAuthTokenMock.mockResolvedValueOnce({
      id: 'tok-r1',
      userId: 'u-1',
      user: { id: 'u-1', email: 'a@b.com', name: 'Ali', emailVerified: null },
    });

    const res = await resetPasswordPost(
      makePost('/api/auth/reset-password', {
        token: 'valid-reset-token-123456',
        password: 'YeniGucluSifre123!',
      }),
    );
    expect(res.status).toBe(200);

    const updateArgs = userUpdateMock.mock.calls[0]?.[0] as {
      data: { passwordHash: string; emailVerified: Date };
    };
    expect(await verifyPassword('YeniGucluSifre123!', updateArgs.data.passwordHash)).toBe(true);
    expect(updateArgs.data.emailVerified).toBeInstanceOf(Date);
    expect(authTokenUpdateMock).toHaveBeenCalled();
    expect(sessionDeleteManyMock).toHaveBeenCalledWith({ where: { userId: 'u-1' } });
  });
});
