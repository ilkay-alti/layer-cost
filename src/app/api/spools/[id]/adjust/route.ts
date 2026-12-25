import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { adjustSpoolStock } from '@/lib/services/inventory-service';
import { createPrismaInventoryAdapter } from '@/lib/services/prisma-inventory-adapter';
import { serializeSpool, serializeTransaction } from '@/lib/services/serializers';
import { adjustSpoolStockSchema } from '@/lib/validators/schemas';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = adjustSpoolStockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz stok düzenleme verisi.' },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const db = createPrismaInventoryAdapter(tx);
      const adjusted = await adjustSpoolStock(db, authResult.userId, id, parsed.data);
      const spool = await tx.spool.findUniqueOrThrow({ where: { id: adjusted.spool.id } });
      const transaction = await tx.spoolTransaction.findUniqueOrThrow({
        where: { id: adjusted.transaction.id },
      });
      return {
        spool: serializeSpool(spool),
        transaction: serializeTransaction(transaction),
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err, 'Stok güncellenirken bir hata oluştu.');
  }
}
