import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { loadPartnerDetail } from '@/lib/services/partner-queries';
import { serializePartnerWithSummary } from '@/lib/services/serializers';
import { updatePartnerSchema } from '@/lib/validators/schemas';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const detail = await loadPartnerDetail(authResult.userId, id);
    if (!detail) {
      return NextResponse.json({ error: 'Satış noktası bulunamadı.' }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err, 'Satış noktası detayı yüklenirken bir hata oluştu.');
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updatePartnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz güncelleme verisi.' },
        { status: 400 },
      );
    }

    const existing = await prisma.salesPartner.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Satış noktası bulunamadı.' }, { status: 404 });
    }

    const updated = await prisma.salesPartner.update({
      where: { id },
      data: parsed.data,
      include: { deliveries: true, sales: true, payments: true, stocks: true },
    });
    return NextResponse.json(serializePartnerWithSummary(updated));
  } catch (err) {
    return handleApiError(err, 'Satış noktası güncellenirken bir hata oluştu.');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const existing = await prisma.salesPartner.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Satış noktası bulunamadı.' }, { status: 404 });
    }
    await prisma.salesPartner.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err, 'Satış noktası silinirken bir hata oluştu.');
  }
}
