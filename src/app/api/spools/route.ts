import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { computeSpoolStatus } from '@/lib/warehouse/spool-status';
import { serializeSpool } from '@/lib/services/serializers';
import { createSpoolSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const spools = await prisma.spool.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(spools.map(serializeSpool));
  } catch (err) {
    return handleApiError(err, 'Makaralar yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createSpoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz makara verisi.' },
        { status: 400 },
      );
    }

    const spool = await prisma.$transaction(async (tx) => {
      const settings = await tx.userSettings.findUnique({
        where: { userId: authResult.userId },
      });
      const status = computeSpoolStatus(
        parsed.data.remainingGrams,
        parsed.data.lowStockThresholdGrams,
        settings?.lowStockThresholdGrams ?? 150,
      );

      const created = await tx.spool.create({
        data: {
          ...parsed.data,
          userId: authResult.userId,
          status,
        },
      });

      await tx.spoolTransaction.create({
        data: {
          userId: authResult.userId,
          spoolId: created.id,
          type: 'INITIAL',
          deltaGrams: created.remainingGrams,
          balanceAfterGrams: created.remainingGrams,
          note: 'İlk stok kaydı',
        },
      });

      return created;
    });

    return NextResponse.json(serializeSpool(spool), { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Makara eklenirken bir hata oluştu.');
  }
}
