import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceError } from '@/lib/services/inventory-service';

const authMock = vi.fn();

vi.mock('@/auth', () => ({
  auth: () => authMock(),
}));

import { handleApiError, requireUserId } from './api-helpers';

describe('API Yardımcıları (requireUserId & handleApiError)', () => {
  afterEach(() => {
    authMock.mockReset();
    vi.restoreAllMocks();
  });

  it('requireUserId oturum yoksa 401 Türkçe hata döner', async () => {
    authMock.mockResolvedValueOnce(null);
    const result = await requireUserId();
    expect(result.userId).toBeUndefined();
    expect(result.error?.status).toBe(401);
    const body = (await result.error?.json()) as { error: string };
    expect(body.error).toMatch(/giriş yapmalısınız/i);
  });

  it('requireUserId geçerli oturumda userId döner', async () => {
    authMock.mockResolvedValueOnce({ user: { id: 'user-42', email: 'test@layercost.app' } });
    const result = await requireUserId();
    expect(result.error).toBeUndefined();
    expect(result.userId).toBe('user-42');
  });

  it('handleApiError ServiceError durum kodunu ve mesajını korur, bilinmeyen hataları 500 ile gizler', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const svcRes = handleApiError(new ServiceError('Yetkisiz erişim', 403), 'Genel hata');
    expect(svcRes.status).toBe(403);
    expect((await svcRes.json()) as { error: string }).toEqual({ error: 'Yetkisiz erişim' });

    const genericRes = handleApiError(
      new Error('SENSITIVE_DB_CONNECTION_STRING'),
      'Makaralar yüklenemedi.',
    );
    expect(genericRes.status).toBe(500);
    const genericBody = (await genericRes.json()) as { error: string };
    expect(genericBody.error).toBe('Makaralar yüklenemedi.');
    expect(genericBody.error).not.toContain('SENSITIVE_DB');
    expect(errSpy).toHaveBeenCalledTimes(1);
  });
});
