import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '@/lib/password';

const findUniqueMock = vi.fn();
const createMock = vi.fn();
const issueAuthTokenMock = vi.fn();
const sendVerificationEmailMock = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
      create: (...args: unknown[]) => createMock(...args),
    },
  },
}));

vi.mock('@/lib/auth/auth-tokens', () => ({
  issueAuthToken: (...args: unknown[]) => issueAuthTokenMock(...args),
}));

vi.mock('@/lib/email/mailer', () => ({
  getAppBaseUrl: () => 'http://localhost:3000',
  sendVerificationEmail: (...args: unknown[]) => sendVerificationEmailMock(...args),
}));

import { POST } from './route';

function jsonReq(body: unknown) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/register', () => {
  const originalRequire = process.env.REQUIRE_EMAIL_VERIFICATION;

  afterEach(() => {
    findUniqueMock.mockReset();
    createMock.mockReset();
    issueAuthTokenMock.mockReset();
    sendVerificationEmailMock.mockReset();
    if (originalRequire === undefined) {
      delete process.env.REQUIRE_EMAIL_VERIFICATION;
    } else {
      process.env.REQUIRE_EMAIL_VERIFICATION = originalRequire;
    }
  });

  it('zayıf şifre (rakamsız veya kısa) ve geçersiz e-postayı 400 ile reddeder', async () => {
    expect(
      (await POST(jsonReq({ name: 'Ali', email: 'gecersiz', password: '123' }))).status,
    ).toBe(400);
    expect(
      (await POST(jsonReq({ name: 'Ali', email: 'ali@atolye.com', password: 'sadeceharfler' })))
        .status,
    ).toBe(400);
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it('zorunlu modda zaten kayıtlı ve doğrulanmamış e-posta için 409 ve açıklayıcı uyarı döner', async () => {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    findUniqueMock.mockResolvedValueOnce({
      id: 'u-existing',
      email: 'ali@atolye.com',
      emailVerified: null,
    });
    const res = await POST(
      jsonReq({ name: 'Ali Kaya', email: 'ALI@ATOLYE.COM', password: 'GucluPassword123' }),
    );
    expect(res.status).toBe(409);
    const json = (await res.json()) as { error: string };
    expect(json.error).toMatch(/henüz doğrulanmamış/i);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('isteğe bağlı modda geçerli kayıtta emailVerified: null kaydeder, token üretir ve requiresEmailVerification: false döner', async () => {
    delete process.env.REQUIRE_EMAIL_VERIFICATION;
    findUniqueMock.mockResolvedValueOnce(null);
    createMock.mockImplementationOnce(async ({ data }: { data: { passwordHash: string } }) => ({
      id: 'u-new',
      name: 'Ayşe Demir',
      email: 'ayse@atolye.com',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      _capturedHash: data.passwordHash,
    }));
    issueAuthTokenMock.mockResolvedValueOnce({
      rawToken: 'raw-verify-token-123456',
      expiresAt: new Date(),
    });
    sendVerificationEmailMock.mockResolvedValueOnce({ delivered: true, mode: 'console' });

    const res = await POST(
      jsonReq({ name: 'Ayşe Demir', email: 'Ayse@Atolye.com', password: 'SuperSecret99!' }),
    );
    expect(res.status).toBe(201);

    const passedData = (
      createMock.mock.calls[0]?.[0] as {
        data: { passwordHash: string; email: string; emailVerified: null };
      }
    ).data;
    expect(passedData.email).toBe('ayse@atolye.com');
    expect(passedData.emailVerified).toBeNull();
    expect(await verifyPassword('SuperSecret99!', passedData.passwordHash)).toBe(true);
    expect(issueAuthTokenMock).toHaveBeenCalledWith('u-new', 'EMAIL_VERIFICATION');
    expect(sendVerificationEmailMock).toHaveBeenCalledWith({
      to: 'ayse@atolye.com',
      name: 'Ayşe Demir',
      token: 'raw-verify-token-123456',
      baseUrl: 'http://localhost:3000',
    });

    const json = (await res.json()) as {
      user: Record<string, unknown>;
      requiresEmailVerification: boolean;
      emailSent: boolean;
    };
    expect(json.user.passwordHash).toBeUndefined();
    expect(json.requiresEmailVerification).toBe(false);
    expect(json.emailSent).toBe(true);
  });

  it('zorunlu modda requiresEmailVerification: true döner', async () => {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    findUniqueMock.mockResolvedValueOnce(null);
    createMock.mockResolvedValueOnce({
      id: 'u-strict',
      name: 'Test Strict',
      email: 'strict@atolye.com',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    issueAuthTokenMock.mockResolvedValueOnce({
      rawToken: 'raw-verify-token-strict',
      expiresAt: new Date(),
    });
    sendVerificationEmailMock.mockResolvedValueOnce({ delivered: true, mode: 'console' });

    const res = await POST(
      jsonReq({ name: 'Test Strict', email: 'strict@atolye.com', password: 'SuperSecret99!' }),
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { requiresEmailVerification: boolean };
    expect(json.requiresEmailVerification).toBe(true);
  });

  it('aynı IP’den aşırı kayıt denemelerinde 429 ve Retry-After başlığı döner', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await POST(
        new Request('http://localhost/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '198.51.100.42',
          },
          body: JSON.stringify({ name: 'A', email: 'x', password: '1' }),
        }),
      );
      expect(res.status).toBe(400);
    }

    const blocked = await POST(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '198.51.100.42',
        },
        body: JSON.stringify({ name: 'A', email: 'x', password: '1' }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
  });
});
