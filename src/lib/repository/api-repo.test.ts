import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiRepository } from './api-repo';

describe('ApiRepository (HTTP İstemci Adaptörü)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('endpoint yollarını, HTTP metodlarını, JSON gövdelerini ve URL kodlu QR tokenlarını doğru gönderir', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const repo = createApiRepository();

    await repo.getDashboardData();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/dashboard',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    );

    await repo.getFinanceData();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/finance', expect.any(Object));

    await repo.getProjectByQr('LC/PART+01');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects/qr/LC%2FPART%2B01',
      expect.any(Object),
    );

    await repo.getSpoolByQr('LC SPO 01');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/spools/qr/LC%20SPO%2001',
      expect.any(Object),
    );

    await repo.transitionDelivery('del-7', { nextStatus: 'IN_TRANSIT', trackingCode: 'TR-1' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/deliveries/del-7/transition',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ nextStatus: 'IN_TRANSIT', trackingCode: 'TR-1' }),
      }),
    );

    await repo.assignAmsSlot('slot-2', 'spool-9');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/ams/slots/slot-2',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ spoolId: 'spool-9' }),
      }),
    );
  });

  it('204 No Content yanıtını undefined döner ve sunucu/JSON dışı hataları anlamlı Türkçe mesajla fırlatır', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const repo = createApiRepository();

    // 204 DELETE
    fetchMock.mockResolvedValueOnce({ ok: true, status: 204 });
    await expect(repo.deleteSpool('sp-1')).resolves.toBeUndefined();

    // JSON hata gövdesi
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ error: 'Stok yetersiz.' }),
    });
    await expect(repo.listSpools()).rejects.toThrow('Stok yetersiz.');

    // Bozuk/HTML hata gövdesi
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('not json');
      },
    });
    await expect(repo.listProjects()).rejects.toThrow('Sunucu hatası oluştu.');
  });
});
