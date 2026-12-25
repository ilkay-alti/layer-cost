import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializePartnerWithSummary } from '@/lib/services/serializers';
import { createPartnerSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const partners = await prisma.salesPartner.findMany({
      where: { userId: authResult.userId },
      include: { deliveries: true, sales: true, payments: true, stocks: true },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(partners.map(serializePartnerWithSummary));
  } catch (err) {
    return handleApiError(err, 'Satış noktaları yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createPartnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz satış noktası verisi.' },
        { status: 400 },
      );
    }

    const created = await prisma.salesPartner.create({
      data: {
        ...parsed.data,
        userId: authResult.userId,
      },
      include: { deliveries: true, sales: true, payments: true, stocks: true },
    });
    return NextResponse.json(serializePartnerWithSummary(created), { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Satış noktası oluşturulurken bir hata oluştu.');
  }
}
