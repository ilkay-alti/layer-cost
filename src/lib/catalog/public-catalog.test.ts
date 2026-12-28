import { describe, expect, it } from 'vitest';
import {
  filterPublicCatalogItems,
  serializePublicCatalog,
  type RawPublicCatalogProject,
} from './public-catalog';

const makeProject = (
  overrides: Partial<RawPublicCatalogProject> & Record<string, unknown> = {},
): RawPublicCatalogProject =>
  ({
    id: 'proj-1',
    name: 'Espresso Tamper Standı',
    description: 'Dahili açıklama',
    catalogDescription: 'Müşteriye özel şık açıklama',
    thumbnailDataUrl: 'data:image/webp;base64,AAA',
    tags: ['Kahve', 'HEDİYELİK', 'kahve'],
    isCatalogVisible: true,
    catalogPrice: 450,
    suggestedRetailPrice: 520,
    warehouseStockQty: 4,
    group: {
      id: 'grp-1',
      name: 'Kahve Seti',
      slug: 'kahve-seti',
      description: 'Barista aksesuarları',
      colorHex: '#F59E0B',
      sortOrder: 0,
    },
    filaments: [
      { material: 'PLA', colorHex: '#27272a' },
      { material: 'PLA', colorHex: '#27272A' },
      { material: 'PETG', colorHex: '#06B6D4' },
    ],
    // Bilerek sızma testi için hassas alanlar eklenir
    calculatedCogs: 145.5,
    estimatedNetProfit: 210.25,
    hourlyLaborRate: 250,
    electricityRatePerKwh: 3.5,
    userId: 'secret-user-id',
    email: 'gizli@atolye.local',
    ...overrides,
  }) as unknown as RawPublicCatalogProject;

describe('catalog/public-catalog', () => {
  it('hiçbir maliyet, kâr, dahili stok adedi veya kullanıcı bilgisini dışarı sızdırmaz', () => {
    const catalog = serializePublicCatalog(
      {
        catalogSlug: 'kuzey-3d',
        catalogTitle: 'Kuzey 3D Atölye',
        catalogSubtitle: 'El yapımı 3D baskı tasarımlar',
        catalogWhatsapp: '05320001122',
        catalogShowPrices: true,
        catalogShowStockBadge: true,
        currency: 'TRY',
      },
      [
        makeProject(),
        makeProject({ id: 'proj-hidden', name: 'Gizli Prototip', isCatalogVisible: false }),
      ],
    );

    expect(catalog.items).toHaveLength(1);
    const item = catalog.items[0]!;
    expect(item.name).toBe('Espresso Tamper Standı');
    expect(item.description).toBe('Müşteriye özel şık açıklama');
    expect(item.price).toBe(450);
    expect(item.availability).toBe('IN_STOCK');
    expect(item.tags).toEqual(['kahve', 'hediyelik']);
    expect(item.colors).toEqual([
      { material: 'PLA', colorHex: '#27272A' },
      { material: 'PETG', colorHex: '#06B6D4' },
    ]);

    const json = JSON.stringify(catalog);
    for (const forbidden of [
      'calculatedCogs',
      'estimatedNetProfit',
      'hourlyLaborRate',
      'electricityRatePerKwh',
      'warehouseStockQty',
      'userId',
      'secret-user-id',
      'gizli@atolye.local',
      '145.5',
      '210.25',
      'Gizli Prototip',
    ]) {
      expect(json).not.toContain(forbidden);
    }

    expect(catalog.groups).toEqual([
      {
        id: 'grp-1',
        name: 'Kahve Seti',
        slug: 'kahve-seti',
        description: 'Barista aksesuarları',
        colorHex: '#F59E0B',
        itemCount: 1,
      },
    ]);
  });

  it('fiyat ve stok rozeti kapatıldığında null döndürür ve MADE_TO_ORDER hesaplar', () => {
    const hidden = serializePublicCatalog(
      {
        catalogSlug: 'kuzey-3d',
        catalogTitle: null,
        catalogSubtitle: null,
        catalogWhatsapp: null,
        catalogShowPrices: false,
        catalogShowStockBadge: false,
        currency: 'TRY',
        ownerName: 'Atölye Vitrin',
      },
      [makeProject({ catalogPrice: null, warehouseStockQty: 0 })],
    );

    expect(hidden.title).toBe('Atölye Vitrin');
    expect(hidden.items[0]?.price).toBeNull();
    expect(hidden.items[0]?.availability).toBeNull();

    const withBadge = serializePublicCatalog(
      {
        catalogSlug: 'kuzey-3d',
        catalogTitle: 'Test',
        catalogSubtitle: null,
        catalogWhatsapp: null,
        catalogShowPrices: true,
        catalogShowStockBadge: true,
        currency: 'TRY',
      },
      [makeProject({ catalogPrice: null, suggestedRetailPrice: 520, warehouseStockQty: 0 })],
    );

    expect(withBadge.items[0]?.price).toBe(520);
    expect(withBadge.items[0]?.availability).toBe('MADE_TO_ORDER');
  });

  it('grup slug, etiket ve arama sorgusuna göre doğru filtreler', () => {
    const catalog = serializePublicCatalog(
      {
        catalogSlug: 'kuzey-3d',
        catalogTitle: 'Test',
        catalogSubtitle: null,
        catalogWhatsapp: null,
        catalogShowPrices: true,
        catalogShowStockBadge: true,
        currency: 'TRY',
      },
      [
        makeProject({ id: 'p1', name: 'Tamper Standı', tags: ['kahve', 'barista'] }),
        makeProject({
          id: 'p2',
          name: 'Masa Lambası',
          tags: ['aydınlatma'],
          group: {
            id: 'grp-2',
            name: 'Aydınlatma',
            slug: 'aydinlatma',
            description: null,
            colorHex: '#06B6D4',
          },
        }),
        makeProject({ id: 'p3', name: 'Anahtarlık', tags: ['hediyelik'], group: null }),
      ],
    );

    expect(filterPublicCatalogItems(catalog.items, { groupSlug: 'kahve-seti' })).toHaveLength(
      1,
    );
    expect(
      filterPublicCatalogItems(catalog.items, { groupSlug: '__ungrouped__' }),
    ).toHaveLength(1);
    expect(filterPublicCatalogItems(catalog.items, { tag: 'aydınlatma' })[0]?.id).toBe('p2');
    expect(filterPublicCatalogItems(catalog.items, { query: 'barista' })[0]?.id).toBe('p1');
  });
});
