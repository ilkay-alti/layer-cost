import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { assignSpoolToAmsSlot } from '@/lib/services/inventory-service';
import { createPrismaInventoryAdapter } from '@/lib/services/prisma-inventory-adapter';
import { serializePrinter } from '@/lib/services/serializers';
import { assignAmsSlotSchema } from '@/lib/validators/schemas';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slotId: string }> },
) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { slotId } = await context.params;

  try {
    const body = await request.json();
    const parsed = assignAmsSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Geçersiz AMS slot verisi.' }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const db = createPrismaInventoryAdapter(tx);
      await assignSpoolToAmsSlot(db, authResult.userId, slotId, parsed.data.spoolId);
    });

    const printers = await prisma.printer.findMany({
      where: { userId: authResult.userId },
      include: { amsUnits: { include: { slots: true } } },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return NextResponse.json(printers.map(serializePrinter));
  } catch (err) {
    return handleApiError(err, 'AMS slotu güncellenirken bir hata oluştu.');
  }
}
