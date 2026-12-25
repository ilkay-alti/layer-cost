import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { loadPartnerDetail } from '@/lib/services/partner-queries';
import { createPrismaProductionAdapter } from '@/lib/services/prisma-production-adapter';
import { returnFromPartner } from '@/lib/services/production-partner-service';
import { returnPartnerStockSchema } from '@/lib/validators/schemas';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = returnPartnerStockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz iade verisi.' },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (tx) => {
      const db = createPrismaProductionAdapter(tx);
      await returnFromPartner(db, authResult.userId, id, parsed.data);
    });

    const detail = await loadPartnerDetail(authResult.userId, id);
    return NextResponse.json(detail, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'İade işlemi kaydedilirken bir hata oluştu.');
  }
}
