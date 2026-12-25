import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { createPrismaProductionAdapter } from '@/lib/services/prisma-production-adapter';
import { transitionDeliveryStatus } from '@/lib/services/production-partner-service';
import { serializePartnerDelivery } from '@/lib/services/serializers';
import { transitionDeliverySchema } from '@/lib/validators/schemas';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = transitionDeliverySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz teslimat durum geçişi.' },
        { status: 400 },
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const db = createPrismaProductionAdapter(tx);
      await transitionDeliveryStatus(db, authResult.userId, id, parsed.data);
      const row = await tx.partnerDelivery.findUniqueOrThrow({
        where: { id },
        include: { items: true, partner: { select: { name: true } } },
      });
      return serializePartnerDelivery(row);
    });

    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err, 'Teslimat durumu güncellenirken bir hata oluştu.');
  }
}
