import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '@/lib/password';

const findUniqueMock = vi.fn();
const createMock = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
      create: (...args: unknown[]) => createMock(...args),
    },
  },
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
  afterEach(() => {
    findUniqueMock.mockReset();
    createMock.mockReset();
  });

  it('geçersiz e-posta veya kısa şifreyi 400 ile reddeder', async () => {
    const res = await POST(jsonReq({ name: 'Ali', email: 'gecersiz', password: '123' }));
    expect(res.status).toBe(400);
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it('zaten kayıtlı e-posta için 409 Conflict döner', async () => {
    findUniqueMock.mockResolvedValueOnce({ id: 'u-existing', email: 'ali@atolye.com' });
    const res = await POST(
      jsonReq({ name: 'Ali Kaya', email: 'ALI@ATOLYE.COM', password: 'gucluPassword123' }),
    );
    expect(res.status).toBe(409);
    expect(findUniqueMock).toHaveBeenCalledWith({ where: { email: 'ali@atolye.com' } });
    expect(createMock).not.toHaveBeenCalled();
  });

  it('geçerli kayıtta şifreyi scrypt ile hashler, 201 döner ve yanıtta passwordHash sızdırmaz', async () => {
    findUniqueMock.mockResolvedValueOnce(null);
    createMock.mockImplementationOnce(async ({ data }: { data: { passwordHash: string } }) => ({
      id: 'u-new',
      name: 'Ayşe Demir',
      email: 'ayse@atolye.com',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      _capturedHash: data.passwordHash,
    }));

    const res = await POST(
      jsonReq({ name: 'Ayşe Demir', email: 'Ayse@Atolye.com', password: 'SuperSecret99!' }),
    );
    expect(res.status).toBe(201);

    const passedData = (
      createMock.mock.calls[0]?.[0] as { data: { passwordHash: string; email: string } }
    ).data;
    expect(passedData.email).toBe('ayse@atolye.com');
    expect(passedData.passwordHash).not.toBe('SuperSecret99!');
    expect(await verifyPassword('SuperSecret99!', passedData.passwordHash)).toBe(true);

    const json = (await res.json()) as { user: Record<string, unknown> };
    expect(json.user.passwordHash).toBeUndefined();
    expect(json.user.email).toBe('ayse@atolye.com');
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
