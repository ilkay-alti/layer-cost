import { afterEach, describe, expect, it, vi } from 'vitest';

const deleteManyMock = vi.fn();
const createMock = vi.fn();
const findUniqueMock = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        authToken: {
          deleteMany: (...args: unknown[]) => deleteManyMock(...args),
          create: (...args: unknown[]) => createMock(...args),
        },
      }),
    authToken: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
    },
  },
}));

import {
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,
  findValidAuthToken,
  generateRawAuthToken,
  hashAuthToken,
  issueAuthToken,
  sanitizeCallbackUrl,
} from './auth-tokens';

describe('auth-tokens', () => {
  afterEach(() => {
    deleteManyMock.mockReset();
    createMock.mockReset();
    findUniqueMock.mockReset();
  });

  it('yüksek entropili benzersiz token üretir ve deterministik SHA-256 hash oluşturur', () => {
    const t1 = generateRawAuthToken();
    const t2 = generateRawAuthToken();
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(t1).not.toBe(t2);
    expect(hashAuthToken(t1)).toBe(hashAuthToken(t1));
    expect(hashAuthToken(t1)).not.toBe(hashAuthToken(t2));
  });

  it('issueAuthToken eski kullanılmamış tokenları silip yalnızca hash saklar', async () => {
    deleteManyMock.mockResolvedValueOnce({ count: 1 });
    createMock.mockResolvedValueOnce({ id: 'tok-1' });

    const before = Date.now();
    const result = await issueAuthToken('u-1', 'EMAIL_VERIFICATION');
    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { userId: 'u-1', type: 'EMAIL_VERIFICATION', usedAt: null },
    });

    const createData = (createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> })
      .data;
    expect(createData.tokenHash).toBe(hashAuthToken(result.rawToken));
    expect(createData.tokenHash).not.toBe(result.rawToken);
    expect(result.expiresAt.getTime() - before).toBeGreaterThanOrEqual(
      EMAIL_VERIFICATION_TTL_MS - 1000,
    );

    deleteManyMock.mockResolvedValueOnce({ count: 0 });
    createMock.mockResolvedValueOnce({ id: 'tok-2' });
    const reset = await issueAuthToken('u-1', 'PASSWORD_RESET');
    expect(reset.expiresAt.getTime() - before).toBeLessThanOrEqual(
      PASSWORD_RESET_TTL_MS + 5000,
    );
  });

  it('findValidAuthToken yanlış tip, kullanılmış veya süresi dolmuş tokenları reddeder', async () => {
    const raw = generateRawAuthToken();
    const base = {
      id: 'tok-1',
      userId: 'u-1',
      type: 'EMAIL_VERIFICATION',
      tokenHash: hashAuthToken(raw),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: { id: 'u-1', email: 'a@b.com', name: 'Ali', emailVerified: null },
    };

    findUniqueMock.mockResolvedValueOnce({ ...base, type: 'PASSWORD_RESET' });
    expect(await findValidAuthToken(raw, 'EMAIL_VERIFICATION')).toBeNull();

    findUniqueMock.mockResolvedValueOnce({ ...base, usedAt: new Date() });
    expect(await findValidAuthToken(raw, 'EMAIL_VERIFICATION')).toBeNull();

    findUniqueMock.mockResolvedValueOnce({
      ...base,
      expiresAt: new Date(Date.now() - 1000),
    });
    expect(await findValidAuthToken(raw, 'EMAIL_VERIFICATION')).toBeNull();

    findUniqueMock.mockResolvedValueOnce(base);
    expect(await findValidAuthToken(raw, 'EMAIL_VERIFICATION')).toEqual(base);
  });

  it('sanitizeCallbackUrl harici ve tehlikeli yönlendirmeleri engeller', () => {
    expect(sanitizeCallbackUrl('/production')).toBe('/production');
    expect(sanitizeCallbackUrl('//evil.com')).toBe('/dashboard');
    expect(sanitizeCallbackUrl('https://evil.com')).toBe('/dashboard');
    expect(sanitizeCallbackUrl('/\\evil.com')).toBe('/dashboard');
  });
});
