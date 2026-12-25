import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { revertPrintJobDeduction } from '@/lib/services/inventory-service';
import { createPrismaInventoryAdapter } from '@/lib/services/prisma-inventory-adapter';
import { serializeJob } from '@/lib/services/serializers';

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const revertedJob = await prisma.$transaction(async (tx) => {
      const db = createPrismaInventoryAdapter(tx);
      await revertPrintJobDeduction(db, authResult.userId, id);
      const fullJob = await tx.printJob.findUniqueOrThrow({
        where: { id },
        include: { spoolUsages: true },
      });
      return serializeJob(fullJob);
    });

    return NextResponse.json(revertedJob);
  } catch (err) {
    return handleApiError(err, 'Stok düşümü geri alınırken bir hata oluştu.');
  }
}
