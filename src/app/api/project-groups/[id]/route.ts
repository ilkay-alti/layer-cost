import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { slugifyTurkish } from '@/lib/catalog/tags';
import { serializeProjectGroup } from '@/lib/services/serializers';
import { updateProjectGroupSchema } from '@/lib/validators/schemas';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateProjectGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz grup güncelleme verisi.' },
        { status: 400 },
      );
    }

    const existing = await prisma.projectGroup.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Proje grubu bulunamadı.' }, { status: 404 });
    }

    let nextSlug = existing.slug;
    if (parsed.data.name && parsed.data.name.toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await prisma.projectGroup.findFirst({
        where: {
          userId: authResult.userId,
          id: { not: id },
          name: { equals: parsed.data.name, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: 'Bu isimde başka bir grup zaten mevcut.' },
          { status: 409 },
        );
      }

      const baseSlug = slugifyTurkish(parsed.data.name) || 'grup';
      nextSlug = baseSlug;
      let suffix = 2;
      while (
        await prisma.projectGroup.findFirst({
          where: { userId: authResult.userId, slug: nextSlug, id: { not: id } },
          select: { id: true },
        })
      ) {
        nextSlug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }
    }

    const updated = await prisma.projectGroup.update({
      where: { id },
      data: {
        ...parsed.data,
        slug: nextSlug,
      },
      include: { _count: { select: { projects: true } } },
    });

    return NextResponse.json(serializeProjectGroup(updated));
  } catch (err) {
    return handleApiError(err, 'Proje grubu güncellenirken bir hata oluştu.');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const existing = await prisma.projectGroup.findFirst({
      where: { id, userId: authResult.userId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Proje grubu bulunamadı.' }, { status: 404 });
    }
    await prisma.projectGroup.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err, 'Proje grubu silinirken bir hata oluştu.');
  }
}
