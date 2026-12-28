import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { serializePublicCatalog } from '@/lib/catalog/public-catalog';
import { PublicCatalogView } from '@/components/catalog/public-catalog-view';

export const dynamic = 'force-dynamic';

async function loadPublicCatalog(slug: string) {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return null;

  const settings = await prisma.userSettings.findFirst({
    where: { catalogSlug: slug, catalogEnabled: true },
    select: {
      userId: true,
      currency: true,
      catalogSlug: true,
      catalogTitle: true,
      catalogSubtitle: true,
      catalogWhatsapp: true,
      catalogShowPrices: true,
      catalogShowStockBadge: true,
      user: { select: { name: true } },
    },
  });

  if (!settings || !settings.catalogSlug) return null;

  const projects = await prisma.project.findMany({
    where: { userId: settings.userId, isCatalogVisible: true },
    select: {
      id: true,
      name: true,
      description: true,
      catalogDescription: true,
      thumbnailDataUrl: true,
      tags: true,
      isCatalogVisible: true,
      catalogPrice: true,
      suggestedRetailPrice: true,
      warehouseStockQty: true,
      group: {
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          colorHex: true,
          sortOrder: true,
        },
      },
      filaments: {
        select: {
          material: true,
          colorHex: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return serializePublicCatalog(
    {
      catalogSlug: settings.catalogSlug,
      catalogTitle: settings.catalogTitle,
      catalogSubtitle: settings.catalogSubtitle,
      catalogWhatsapp: settings.catalogWhatsapp,
      catalogShowPrices: settings.catalogShowPrices,
      catalogShowStockBadge: settings.catalogShowStockBadge,
      currency: settings.currency,
      ownerName: settings.user?.name ?? null,
    },
    projects,
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await loadPublicCatalog(slug);
  if (!catalog) {
    return { title: 'Katalog Bulunamadı | LayerCost' };
  }
  return {
    title: `${catalog.title} — Ürün Kataloğu`,
    description: catalog.subtitle ?? `${catalog.title} 3D baskı ürün ve koleksiyon kataloğu.`,
  };
}

export default async function PublicCatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ group?: string; tag?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const catalog = await loadPublicCatalog(slug);
  if (!catalog) {
    notFound();
  }

  return (
    <PublicCatalogView
      catalog={catalog}
      initialGroupSlug={typeof query.group === 'string' ? query.group : null}
      initialTag={typeof query.tag === 'string' ? query.tag : null}
    />
  );
}
