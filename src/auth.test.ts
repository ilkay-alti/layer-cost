import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from './lib/password';

const findUniqueMock = vi.fn();

vi.mock('next-auth', () => {
  class CredentialsSignin extends Error {
    code = 'credentials';
  }
  return {
    default: () => ({
      handlers: {},
      auth: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
    }),
    CredentialsSignin,
  };
});

vi.mock('next-auth/providers/credentials', () => ({
  default: (cfg: unknown) => cfg,
}));

vi.mock('next-auth/providers/github', () => ({
  default: (cfg: unknown) => cfg,
}));

vi.mock('next-auth/providers/google', () => ({
  default: (cfg: unknown) => cfg,
}));

vi.mock('@auth/prisma-adapter', () => ({
  PrismaAdapter: () => ({}),
}));

vi.mock('./lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
      update: vi.fn(),
    },
  },
}));

import { EmailNotVerifiedError, authorizeCredentials } from './auth';

describe('authorizeCredentials (İsteğe Bağlı / Zorunlu E-posta Doğrulama Kapısı)', () => {
  const originalRequire = process.env.REQUIRE_EMAIL_VERIFICATION;

  afterEach(() => {
    findUniqueMock.mockReset();
    if (originalRequire === undefined) {
      delete process.env.REQUIRE_EMAIL_VERIFICATION;
    } else {
      process.env.REQUIRE_EMAIL_VERIFICATION = originalRequire;
    }
  });

  it('varsayılan (isteğe bağlı) modda doğrulanmamış hesap doğru şifre ile giriş yapabilir', async () => {
    delete process.env.REQUIRE_EMAIL_VERIFICATION;
    const passwordHash = await hashPassword('DogruSifre123');
    findUniqueMock.mockResolvedValueOnce({
      id: 'u-opt',
      name: 'Ali',
      email: 'ali@atolye.com',
      image: null,
      passwordHash,
      emailVerified: null,
    });

    const res = await authorizeCredentials({
      email: 'ALI@ATOLYE.COM',
      password: 'DogruSifre123',
    });
    expect(res).toEqual({
      id: 'u-opt',
      name: 'Ali',
      email: 'ali@atolye.com',
      image: null,
    });
  });

  it('zorunlu modda doğrulanmamış hesapta YANLIŞ şifre verildiğinde genel null döner (keşif koruması)', async () => {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    const passwordHash = await hashPassword('DogruSifre123');
    findUniqueMock.mockResolvedValueOnce({
      id: 'u-1',
      name: 'Ali',
      email: 'ali@atolye.com',
      image: null,
      passwordHash,
      emailVerified: null,
    });

    const res = await authorizeCredentials({
      email: 'ali@atolye.com',
      password: 'YanlisSifre999',
    });
    expect(res).toBeNull();
  });

  it('zorunlu modda doğrulanmamış hesapta DOĞRU şifre verildiğinde EmailNotVerifiedError fırlatır', async () => {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    const passwordHash = await hashPassword('DogruSifre123');
    findUniqueMock.mockResolvedValueOnce({
      id: 'u-1',
      name: 'Ali',
      email: 'ali@atolye.com',
      image: null,
      passwordHash,
      emailVerified: null,
    });

    await expect(
      authorizeCredentials({ email: 'ALI@ATOLYE.COM', password: 'DogruSifre123' }),
    ).rejects.toBeInstanceOf(EmailNotVerifiedError);
  });

  it('doğrulanmış hesapta doğru şifre ile kullanıcı nesnesini döner', async () => {
    const passwordHash = await hashPassword('DogruSifre123');
    findUniqueMock.mockResolvedValueOnce({
      id: 'u-2',
      name: 'Ayşe',
      email: 'ayse@atolye.com',
      image: null,
      passwordHash,
      emailVerified: new Date('2026-01-01T00:00:00.000Z'),
    });

    const res = await authorizeCredentials({
      email: 'ayse@atolye.com',
      password: 'DogruSifre123',
    });
    expect(res).toEqual({
      id: 'u-2',
      name: 'Ayşe',
      email: 'ayse@atolye.com',
      image: null,
    });
  });

  it('kullanıcı bulunamadığında sabit süreli doğrulama sonrası null döner', async () => {
    findUniqueMock.mockResolvedValueOnce(null);
    const res = await authorizeCredentials({
      email: 'yok@atolye.com',
      password: 'HerhangiBirSifre1',
    });
    expect(res).toBeNull();
  });
});
