import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { slugifyTurkish } from '@/lib/catalog/tags';
import { serializeProjectGroup } from '@/lib/services/serializers';
import { createProjectGroupSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const groups = await prisma.projectGroup.findMany({
      where: { userId: authResult.userId },
      include: { _count: { select: { projects: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return NextResponse.json(groups.map(serializeProjectGroup));
  } catch (err) {
    return handleApiError(err, 'Proje grupları yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createProjectGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz grup verisi.' },
        { status: 400 },
      );
    }

    const baseSlug = slugifyTurkish(parsed.data.name) || 'grup';
    const existingByName = await prisma.projectGroup.findFirst({
      where: {
        userId: authResult.userId,
        name: { equals: parsed.data.name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (existingByName) {
      return NextResponse.json({ error: 'Bu isimde bir grup zaten mevcut.' }, { status: 409 });
    }

    let slug = baseSlug;
    let suffix = 2;
    while (
      await prisma.projectGroup.findUnique({
        where: { userId_slug: { userId: authResult.userId, slug } },
        select: { id: true },
      })
    ) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const created = await prisma.projectGroup.create({
      data: {
        userId: authResult.userId,
        name: parsed.data.name,
        slug,
        description: parsed.data.description ?? null,
        colorHex: parsed.data.colorHex,
        sortOrder: parsed.data.sortOrder,
      },
      include: { _count: { select: { projects: true } } },
    });

    return NextResponse.json(serializeProjectGroup(created), { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Proje grubu oluşturulurken bir hata oluştu.');
  }
}
