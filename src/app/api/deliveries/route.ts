import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializePartnerDelivery } from '@/lib/services/serializers';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const deliveries = await prisma.partnerDelivery.findMany({
      where: { userId: authResult.userId },
      include: { items: true, partner: { select: { name: true } } },
      orderBy: { deliveryDate: 'desc' },
    });
    return NextResponse.json(deliveries.map(serializePartnerDelivery));
  } catch (err) {
    return handleApiError(err, 'Teslimatlar yüklenirken bir hata oluştu.');
  }
}
