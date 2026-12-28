import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { slugifyTurkish } from '@/lib/catalog/tags';
import { serializeSettings } from '@/lib/services/serializers';
import { updateSettingsSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId: authResult.userId },
      update: {},
      create: { userId: authResult.userId },
    });
    return NextResponse.json(serializeSettings(settings));
  } catch (err) {
    return handleApiError(err, 'Ayarlar yüklenirken bir hata oluştu.');
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz ayar verisi.' },
        { status: 400 },
      );
    }

    const data = { ...parsed.data };

    if (data.catalogSlug) {
      const taken = await prisma.userSettings.findFirst({
        where: { catalogSlug: data.catalogSlug, userId: { not: authResult.userId } },
        select: { id: true },
      });
      if (taken) {
        return NextResponse.json(
          { error: 'Bu katalog adresi başka bir atölye tarafından kullanılıyor.' },
          { status: 409 },
        );
      }
    }

    if (data.catalogEnabled === true && !data.catalogSlug) {
      const existing = await prisma.userSettings.findUnique({
        where: { userId: authResult.userId },
        select: { catalogSlug: true, catalogTitle: true, user: { select: { name: true } } },
      });
      if (!existing?.catalogSlug) {
        const seedName =
          data.catalogTitle ??
          existing?.catalogTitle ??
          existing?.user?.name ??
          'atolye-katalog';
        const base = slugifyTurkish(seedName, 50) || 'atolye-katalog';
        let candidate = base.length >= 3 ? base : `${base}-3d`;
        const conflict = await prisma.userSettings.findFirst({
          where: { catalogSlug: candidate, userId: { not: authResult.userId } },
          select: { id: true },
        });
        if (conflict) {
          candidate = `${candidate}-${randomBytes(2).toString('hex')}`;
        }
        data.catalogSlug = candidate;
      }
    }

    const updated = await prisma.userSettings.upsert({
      where: { userId: authResult.userId },
      update: data,
      create: { userId: authResult.userId, ...data },
    });

    return NextResponse.json(serializeSettings(updated));
  } catch (err) {
    return handleApiError(err, 'Ayarlar güncellenirken bir hata oluştu.');
  }
}
