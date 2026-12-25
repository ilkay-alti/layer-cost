import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { loadPartnerDetail } from '@/lib/services/partner-queries';
import { createPrismaProductionAdapter } from '@/lib/services/prisma-production-adapter';
import { recordPartnerSale } from '@/lib/services/production-partner-service';
import { recordPartnerSaleSchema } from '@/lib/validators/schemas';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = recordPartnerSaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz satış bildirimi verisi.' },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (tx) => {
      const db = createPrismaProductionAdapter(tx);
      await recordPartnerSale(db, authResult.userId, id, parsed.data);
    });

    const detail = await loadPartnerDetail(authResult.userId, id);
    return NextResponse.json(detail, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Satış bildirimi kaydedilirken bir hata oluştu.');
  }
}
