import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { loadPartnerDetail } from '@/lib/services/partner-queries';
import { createPrismaProductionAdapter } from '@/lib/services/prisma-production-adapter';
import { recordPartnerPayment } from '@/lib/services/production-partner-service';
import { recordPartnerPaymentSchema } from '@/lib/validators/schemas';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = recordPartnerPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz ödeme verisi.' },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (tx) => {
      const db = createPrismaProductionAdapter(tx);
      await recordPartnerPayment(db, authResult.userId, id, parsed.data);
    });

    const detail = await loadPartnerDetail(authResult.userId, id);
    return NextResponse.json(detail, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Ödeme tahsilatı kaydedilirken bir hata oluştu.');
  }
}
