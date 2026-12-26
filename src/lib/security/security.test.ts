import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

import { handleApiError } from '@/lib/api-helpers';
import { createDemoRepository } from '@/lib/repository/demo-repo';
import { createSlidingWindowRateLimiter, extractClientIp } from '@/lib/security/rate-limit';
import {
  createPrintJobWithDeduction,
  ServiceError,
  type InventoryDbClient,
} from '@/lib/services/inventory-service';
import { assertOwnedReferences } from '@/lib/services/ownership';
import { parseSlicerFile } from '@/lib/slicer';
import { parse3mfBuffer } from '@/lib/slicer/parse-3mf';
import { createSupplyItemSchema, loginSchema } from '@/lib/validators/schemas';

describe('Güvenlik Regresyon Testleri (OWASP / IDOR / XSS / DoS / Rate Limit)', () => {
  it('çapraz kiracı yabancı anahtar (Cross-Tenant FK IDOR) referanslarını 404 ile engeller', async () => {
    const fakeDb = {
      printer: {
        findFirst: vi.fn(async ({ where }: { where: { id: string; userId: string } }) =>
          where.id === 'pr-a' && where.userId === 'user-a' ? { id: 'pr-a' } : null,
        ),
      },
      project: {
        findFirst: vi.fn(async ({ where }: { where: { id: string; userId: string } }) =>
          where.id === 'proj-a' && where.userId === 'user-a' ? { id: 'proj-a' } : null,
        ),
      },
      spool: {
        findMany: vi.fn(
          async ({ where }: { where: { id: { in: string[] }; userId: string } }) =>
            where.id.in
              .filter((id) => id === 'sp-a' && where.userId === 'user-a')
              .map((id) => ({ id })),
        ),
      },
      supplyItem: {
        findMany: vi.fn(
          async ({ where }: { where: { id: { in: string[] }; userId: string } }) =>
            where.id.in
              .filter((id) => id === 'sup-a' && where.userId === 'user-a')
              .map((id) => ({ id })),
        ),
      },
    } as unknown as Parameters<typeof assertOwnedReferences>[0];

    // Sahip olduğu kaynaklarla geçmeli
    await expect(
      assertOwnedReferences(fakeDb, 'user-a', {
        printerId: 'pr-a',
        projectId: 'proj-a',
        spoolIds: ['sp-a'],
        supplyItemIds: ['sup-a'],
      }),
    ).resolves.toBeUndefined();

    // Başka kullanıcının yazıcısı, projesi, makarası veya BOM kalemi reddedilmeli
    await expect(
      assertOwnedReferences(fakeDb, 'user-b', { printerId: 'pr-a' }),
    ).rejects.toThrow(ServiceError);
    await expect(
      assertOwnedReferences(fakeDb, 'user-b', { projectId: 'proj-a' }),
    ).rejects.toThrow(/proje\/parça bulunamadı/i);
    await expect(
      assertOwnedReferences(fakeDb, 'user-b', { spoolIds: ['sp-a'] }),
    ).rejects.toThrow(/makara bulunamadı/i);
    await expect(
      assertOwnedReferences(fakeDb, 'user-b', { supplyItemIds: ['sup-a'] }),
    ).rejects.toThrow(/donanım \(BOM\) kalemi bulunamadı/i);
  });

  it('QUEUED baskı emrinde bile başka kullanıcıya ait spoolId enjeksiyonunu reddeder', async () => {
    const db: Partial<InventoryDbClient> = {
      getLowStockThreshold: async () => 150,
      findSpoolById: async (id) =>
        id === 'spool-victim'
          ? {
              id: 'spool-victim',
              userId: 'victim-user',
              qrToken: 'LC-V',
              name: 'Kurban Makara',
              initialWeightGrams: 1000,
              remainingGrams: 900,
              tareWeightGrams: 200,
              lowStockThresholdGrams: 150,
              status: 'ACTIVE',
            }
          : null,
      createPrintJob: vi.fn(),
    };

    await expect(
      createPrintJobWithDeduction(db as InventoryDbClient, 'attacker-user', {
        title: 'IDOR Queued Job',
        status: 'QUEUED',
        quantity: 1,
        actualPrintTimeSeconds: 1800,
        realizedCogs: 100,
        filaments: [
          {
            spoolId: 'spool-victim',
            spoolNameSnapshot: 'Kurban Makara',
            plannedGrams: 100,
            unitCostPerGram: 0.7,
          },
        ],
      }),
    ).rejects.toThrow(/Bağlı makara bulunamadı/i);

    expect(db.createPrintJob).not.toHaveBeenCalled();
  });

  it('supplierUrl içinde javascript:/data:/file: XSS şemalarını engeller, http/https izin verir', () => {
    const dangerousUrls = [
      'javascript:alert(1)',
      'JAVASCRIPT:fetch("https://evil.test")',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
    ];

    for (const url of dangerousUrls) {
      const res = createSupplyItemSchema.safeParse({
        name: 'Mıknatıs',
        category: 'HARDWARE',
        unitCost: 5,
        unitLabel: 'adet',
        supplierUrl: url,
      });
      expect(res.success).toBe(false);
    }

    const safeRes = createSupplyItemSchema.safeParse({
      name: 'Mıknatıs',
      category: 'HARDWARE',
      unitCost: 5,
      unitLabel: 'adet',
      supplierUrl: 'https://tedarikci.example.com/miknatis',
    });
    expect(safeRes.success).toBe(true);
  });

  it('loginSchema 128 karakterden uzun DoS şifrelerini reddeder ve handleApiError bozuk JSON için 400 döner', async () => {
    expect(
      loginSchema.safeParse({
        email: 'test@layercost.app',
        password: 'A'.repeat(129),
      }).success,
    ).toBe(false);

    const res = handleApiError(new SyntaxError('Unexpected token'), 'Fallback');
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/Geçersiz JSON/i);
  });

  it('kayan pencereli hız sınırlayıcı (rate limiter) sınırı aşınca engeller, süre dolunca sıfırlar', () => {
    let clock = 10_000;
    const limiter = createSlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 3,
      now: () => clock,
    });

    expect(limiter.check('ip:1').allowed).toBe(true);
    expect(limiter.check('ip:1').allowed).toBe(true);
    expect(limiter.check('ip:1').allowed).toBe(true);

    const blocked = limiter.check('ip:1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Başka IP etkilenmemeli
    expect(limiter.check('ip:2').allowed).toBe(true);

    // Pencere geçince tekrar izin vermeli
    clock += 61_000;
    expect(limiter.check('ip:1').allowed).toBe(true);

    const req = new Request('http://localhost/api/auth/register', {
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
    });
    expect(extractClientIp(req)).toBe('203.0.113.5');
  });

  it('aşırı büyük dosya ve çok fazla girişli ZIP bombası .3mf arşivlerini reddeder', async () => {
    const oversizedFile = {
      name: 'dev.3mf',
      size: 51 * 1024 * 1024,
      arrayBuffer: async () => new ArrayBuffer(0),
      text: async () => '',
    } as unknown as File;
    await expect(parseSlicerFile(oversizedFile)).rejects.toThrow(/50 MB/i);

    const manyFilesZip = new JSZip();
    for (let i = 0; i < 505; i++) {
      manyFilesZip.file(`f_${i}.txt`, 'x');
    }
    const zipBytes = await manyFilesZip.generateAsync({ type: 'uint8array' });
    await expect(parse3mfBuffer(zipBytes, 'bomb.3mf')).rejects.toThrow(/fazla dosya içeriyor/i);
  });

  it('importDemoJson prototip kirliliğini (__proto__) reddeder ve SVG/javascript: içeriklerini temizler', async () => {
    window.localStorage.clear();
    const repo = createDemoRepository();
    const validRaw = repo.exportDemoJson();

    // Prototip kirliliği payload'ı
    const polluted = `{"__proto__":{"polluted":true},${validRaw.slice(1)}`;
    expect(() => repo.importDemoJson(polluted)).toThrow(/güvenlik dışı anahtar/i);

    // 5 MB üstü DoS payload'ı
    expect(() => repo.importDemoJson(' '.repeat(5_000_001))).toThrow(/5 MB/i);

    // SVG thumbnail ve javascript: supplierUrl içeren geçerli şema -> temizlenerek alınmalı
    const parsed = JSON.parse(validRaw) as {
      projects: Array<{ thumbnailDataUrl: string | null }>;
      supplies: Array<{ supplierUrl: string | null }>;
    };
    parsed.projects[0]!.thumbnailDataUrl = 'data:image/svg+xml;base64,PHN2Zy8+';
    parsed.supplies[0]!.supplierUrl = 'javascript:alert(1)';

    repo.importDemoJson(JSON.stringify(parsed));
    const projectsAfter = await repo.listProjects();
    const suppliesAfter = await repo.listSupplies();

    expect(projectsAfter.some((p) => p.thumbnailDataUrl?.includes('svg+xml'))).toBe(false);
    expect(suppliesAfter.some((s) => s.supplierUrl?.startsWith('javascript:'))).toBe(false);
  });
});
