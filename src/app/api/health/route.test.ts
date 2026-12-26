import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './route';

describe('GET /api/health', () => {
  const originalDbUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }
  });

  it('DATABASE_URL tanımlıyken 200 ok, no-store başlığı döner ve bağlantı bilgisini sızdırmaz', async () => {
    process.env.DATABASE_URL = 'postgresql://secret_user:secret_pass@db.internal:5432/prod';
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const raw = await res.text();
    expect(raw).not.toContain('secret_pass');
    expect(raw).not.toContain('db.internal');

    const body = JSON.parse(raw) as { status: string; service: string; database: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('layercost');
    expect(body.database).toBe('configured');
  });

  it('DATABASE_URL boşsa database alanını not_configured olarak raporlar', async () => {
    process.env.DATABASE_URL = '   ';
    const res = await GET();
    const body = (await res.json()) as { database: string };
    expect(body.database).toBe('not_configured');
  });
});
