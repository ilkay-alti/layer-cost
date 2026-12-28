import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    userSettings: {
      findFirst: vi.fn(),
    },
    project: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('@/lib/prisma', () => ({ prisma: mockPrisma }));

import { GET, publicCatalogLimiter } from './[slug]/route';

describe('/api/public/catalog/[slug]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    publicCatalogLimiter.reset();
  });

  it('kapalı veya olmayan katalog için 404 döner', async () => {
    mockPrisma.userSettings.findFirst.mockResolvedValue(null);

    const res = await GET(new Request('http://localhost/api/public/catalog/kapali-atolye'), {
      params: Promise.resolve({ slug: 'kapali-atolye' }),
    });
    expect(res.status).toBe(404);
  });

  it('açık katalogda yalnızca güvenli alanları döndürür', async () => {
    mockPrisma.userSettings.findFirst.mockResolvedValue({
      userId: 'u-secret',
      currency: 'TRY',
      catalogSlug: 'kuzey-3d',
      catalogTitle: 'Kuzey 3D Atölye',
      catalogSubtitle: 'Tasarım ürünler',
      catalogWhatsapp: '05321112233',
      catalogShowPrices: true,
      catalogShowStockBadge: true,
      user: { name: 'Kuzey' },
    });

    mockPrisma.project.findMany.mockResolvedValue([
      {
        id: 'p-1',
        name: 'Espresso Standı',
        description: 'İç not',
        catalogDescription: 'Barista kalitesinde',
        thumbnailDataUrl: null,
        tags: ['kahve'],
        isCatalogVisible: true,
        catalogPrice: 480,
        suggestedRetailPrice: 520,
        warehouseStockQty: 5,
        group: {
          id: 'g-1',
          name: 'Kahve Seti',
          slug: 'kahve-seti',
          description: null,
          colorHex: '#F59E0B',
          sortOrder: 0,
        },
        filaments: [{ material: 'PLA', colorHex: '#27272A' }],
      },
    ]);

    const res = await GET(new Request('http://localhost/api/public/catalog/kuzey-3d'), {
      params: Promise.resolve({ slug: 'kuzey-3d' }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.title).toBe('Kuzey 3D Atölye');
    expect(data.items[0].price).toBe(480);
    expect(data.items[0].availability).toBe('IN_STOCK');

    const raw = JSON.stringify(data);
    expect(raw).not.toContain('u-secret');
    expect(raw).not.toContain('warehouseStockQty');
    expect(raw).not.toContain('calculatedCogs');
  });

  it('geçersiz slug karakterlerini 404 ile reddeder', async () => {
    const res = await GET(new Request('http://localhost/api/public/catalog/bad%20slug!'), {
      params: Promise.resolve({ slug: 'bad slug!' }),
    });
    expect(res.status).toBe(404);
    expect(mockPrisma.userSettings.findFirst).not.toHaveBeenCalled();
  });
});
