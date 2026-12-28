import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { serializePublicCatalog } from '@/lib/catalog/public-catalog';
import { createSlidingWindowRateLimiter, extractClientIp } from '@/lib/security/rate-limit';

export const publicCatalogLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const ip = extractClientIp(request);
  const limit = publicCatalogLimiter.check(`catalog:${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla istek gönderildi. Lütfen biraz bekleyin.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    );
  }

  const { slug } = await context.params;
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: 'Katalog bulunamadı.' }, { status: 404 });
  }

  try {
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

    if (!settings || !settings.catalogSlug) {
      return NextResponse.json(
        { error: 'Katalog bulunamadı veya yayında değil.' },
        { status: 404 },
      );
    }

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

    const payload = serializePublicCatalog(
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

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      },
    });
  } catch (err) {
    console.error('[public-catalog] error:', err);
    return NextResponse.json(
      { error: 'Katalog yüklenirken bir hata oluştu.' },
      { status: 500 },
    );
  }
}
