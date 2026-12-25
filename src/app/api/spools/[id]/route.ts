import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializeSpool, serializeTransaction } from '@/lib/services/serializers';
import { updateSpoolSchema } from '@/lib/validators/schemas';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const spool = await prisma.spool.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!spool) {
      return NextResponse.json({ error: 'Makara bulunamadı.' }, { status: 404 });
    }
    const transactions = await prisma.spoolTransaction.findMany({
      where: { spoolId: id, userId: authResult.userId },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({
      spool: serializeSpool(spool),
      transactions: transactions.map(serializeTransaction),
    });
  } catch (err) {
    return handleApiError(err, 'Makara detayı yüklenirken bir hata oluştu.');
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateSpoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz makara güncelleme verisi.' },
        { status: 400 },
      );
    }

    const existing = await prisma.spool.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Makara bulunamadı.' }, { status: 404 });
    }

    const updated = await prisma.spool.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json(serializeSpool(updated));
  } catch (err) {
    return handleApiError(err, 'Makara güncellenirken bir hata oluştu.');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const existing = await prisma.spool.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Makara bulunamadı.' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.amsSlot.updateMany({
        where: { spoolId: id },
        data: { spoolId: null },
      });
      await tx.spool.update({
        where: { id },
        data: { status: 'ARCHIVED' },
      });
    });

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err, 'Makara arşivlenirken bir hata oluştu.');
  }
}
