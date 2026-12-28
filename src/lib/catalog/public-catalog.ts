import type { CurrencyCode } from '@/lib/format';
import type { FilamentMaterial } from '@/lib/slicer/types';
import { collectAllTags, normalizeSingleTag, normalizeTags } from './tags';

export type PublicCatalogAvailability = 'IN_STOCK' | 'MADE_TO_ORDER';

export interface PublicCatalogGroupSummary {
  id: string;
  name: string;
  slug: string;
  colorHex: string;
}

export interface PublicCatalogGroupDTO extends PublicCatalogGroupSummary {
  description: string | null;
  itemCount: number;
}

export interface PublicCatalogColorDTO {
  material: FilamentMaterial;
  colorHex: string;
}

export interface PublicCatalogItemDTO {
  id: string;
  name: string;
  description: string | null;
  thumbnailDataUrl: string | null;
  group: PublicCatalogGroupSummary | null;
  tags: string[];
  price: number | null;
  currency: CurrencyCode;
  availability: PublicCatalogAvailability | null;
  colors: PublicCatalogColorDTO[];
}

export interface PublicCatalogDTO {
  slug: string;
  title: string;
  subtitle: string | null;
  whatsappPhone: string | null;
  showPrices: boolean;
  showStockBadge: boolean;
  currency: CurrencyCode;
  groups: PublicCatalogGroupDTO[];
  tags: Array<{ tag: string; count: number }>;
  items: PublicCatalogItemDTO[];
}

export interface RawPublicCatalogSettings {
  catalogSlug: string;
  catalogTitle: string | null;
  catalogSubtitle: string | null;
  catalogWhatsapp: string | null;
  catalogShowPrices: boolean;
  catalogShowStockBadge: boolean;
  currency: CurrencyCode;
  ownerName?: string | null;
}

export interface RawPublicCatalogProject {
  id: string;
  name: string;
  description: string | null;
  catalogDescription: string | null;
  thumbnailDataUrl: string | null;
  tags: string[];
  isCatalogVisible: boolean;
  catalogPrice: number | { toNumber(): number } | string | null;
  suggestedRetailPrice: number | { toNumber(): number } | string;
  warehouseStockQty: number;
  group: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    colorHex: string;
    sortOrder?: number;
  } | null;
  filaments: Array<{
    material: FilamentMaterial;
    colorHex: string;
  }>;
}

function toNumeric(value: number | { toNumber(): number } | string): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  return value.toNumber();
}

function dedupeColors(
  filaments: Array<{ material: FilamentMaterial; colorHex: string }>,
): PublicCatalogColorDTO[] {
  const seen = new Set<string>();
  const colors: PublicCatalogColorDTO[] = [];

  for (const f of filaments) {
    const hex = f.colorHex.toUpperCase();
    const key = `${f.material}:${hex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    colors.push({ material: f.material, colorHex: hex });
  }

  return colors;
}

/**
 * Herkese açık müşteri kataloğunu SIKI ALLOWLIST ile üretir.
 * COGS, kâr, maliyet girdileri, stok adedi, userId ve e-posta gibi dahili alanlar
 * hiçbir koşulda çıktı nesnesine eklenmez.
 */
export function serializePublicCatalog(
  settings: RawPublicCatalogSettings,
  projects: RawPublicCatalogProject[],
): PublicCatalogDTO {
  const visibleProjects = projects.filter((p) => p.isCatalogVisible);
  const groupMap = new Map<string, PublicCatalogGroupDTO & { sortOrder: number }>();

  const items: PublicCatalogItemDTO[] = visibleProjects.map((project) => {
    let groupSummary: PublicCatalogGroupSummary | null = null;
    if (project.group) {
      groupSummary = {
        id: project.group.id,
        name: project.group.name,
        slug: project.group.slug,
        colorHex: project.group.colorHex,
      };
      const existing = groupMap.get(project.group.id);
      if (existing) {
        existing.itemCount += 1;
      } else {
        groupMap.set(project.group.id, {
          ...groupSummary,
          description: project.group.description,
          itemCount: 1,
          sortOrder: project.group.sortOrder ?? 0,
        });
      }
    }

    const rawPrice =
      project.catalogPrice !== null && project.catalogPrice !== undefined
        ? toNumeric(project.catalogPrice)
        : toNumeric(project.suggestedRetailPrice);
    const roundedPrice = Number.isFinite(rawPrice) ? Number(rawPrice.toFixed(2)) : null;

    return {
      id: project.id,
      name: project.name,
      description: project.catalogDescription?.trim() || project.description?.trim() || null,
      thumbnailDataUrl: project.thumbnailDataUrl ?? null,
      group: groupSummary,
      tags: normalizeTags(project.tags ?? []),
      price: settings.catalogShowPrices ? roundedPrice : null,
      currency: settings.currency,
      availability: settings.catalogShowStockBadge
        ? project.warehouseStockQty > 0
          ? 'IN_STOCK'
          : 'MADE_TO_ORDER'
        : null,
      colors: dedupeColors(project.filaments),
    };
  });

  const groups: PublicCatalogGroupDTO[] = Array.from(groupMap.values())
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'tr-TR'))
    .map(({ sortOrder: _sortOrder, ...rest }) => rest);

  return {
    slug: settings.catalogSlug,
    title: settings.catalogTitle?.trim() || settings.ownerName?.trim() || '3D Baskı Kataloğu',
    subtitle: settings.catalogSubtitle?.trim() || null,
    whatsappPhone: settings.catalogWhatsapp?.trim() || null,
    showPrices: settings.catalogShowPrices,
    showStockBadge: settings.catalogShowStockBadge,
    currency: settings.currency,
    groups,
    tags: collectAllTags(items),
    items,
  };
}

export function filterPublicCatalogItems(
  items: PublicCatalogItemDTO[],
  filters: { groupSlug?: string | null; tag?: string | null; query?: string | null },
): PublicCatalogItemDTO[] {
  const groupSlug = filters.groupSlug?.trim() || null;
  const tag = filters.tag ? normalizeSingleTag(filters.tag) : '';
  const query = filters.query?.trim().toLocaleLowerCase('tr-TR') || '';

  return items.filter((item) => {
    if (groupSlug === '__ungrouped__') {
      if (item.group !== null) return false;
    } else if (groupSlug && item.group?.slug !== groupSlug) {
      return false;
    }

    if (tag && !item.tags.includes(tag)) {
      return false;
    }

    if (query) {
      const haystack = [item.name, item.description ?? '', item.group?.name ?? '', ...item.tags]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}
