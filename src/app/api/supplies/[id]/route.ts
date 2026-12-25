import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializeSupply } from '@/lib/services/serializers';
import { updateSupplyItemSchema } from '@/lib/validators/schemas';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateSupplyItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz güncelleme verisi.' },
        { status: 400 },
      );
    }

    const existing = await prisma.supplyItem.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Donanım kalemi bulunamadı.' }, { status: 404 });
    }

    const updated = await prisma.supplyItem.update({
      where: { id },
      data: {
        ...parsed.data,
        ...(parsed.data.supplierUrl !== undefined
          ? { supplierUrl: parsed.data.supplierUrl || null }
          : {}),
      },
    });
    return NextResponse.json(serializeSupply(updated));
  } catch (err) {
    return handleApiError(err, 'Donanım kalemi güncellenirken bir hata oluştu.');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const existing = await prisma.supplyItem.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Donanım kalemi bulunamadı.' }, { status: 404 });
    }
    await prisma.supplyItem.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err, 'Donanım kalemi silinirken bir hata oluştu.');
  }
}
