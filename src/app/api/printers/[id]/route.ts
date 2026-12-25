import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializePrinter } from '@/lib/services/serializers';
import { updatePrinterSchema } from '@/lib/validators/schemas';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updatePrinterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz yazıcı güncelleme verisi.' },
        { status: 400 },
      );
    }

    const existing = await prisma.printer.findFirst({
      where: { id, userId: authResult.userId },
      include: { amsUnits: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Yazıcı bulunamadı.' }, { status: 404 });
    }

    const { amsUnitCount, isDefault, ...fields } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.printer.updateMany({
          where: { userId: authResult.userId },
          data: { isDefault: false },
        });
      }

      if (amsUnitCount !== undefined) {
        const currentAms = existing.amsUnits
          .filter((u) => u.type === 'AMS')
          .sort((a, b) => a.unitIndex - b.unitIndex);
        if (amsUnitCount > currentAms.length) {
          for (let idx = currentAms.length + 1; idx <= amsUnitCount; idx++) {
            await tx.amsUnit.create({
              data: {
                printerId: id,
                type: 'AMS',
                unitIndex: idx,
                name: `AMS ${idx}`,
                slotCount: 4,
                slots: { create: [1, 2, 3, 4].map((slotIndex) => ({ slotIndex })) },
              },
            });
          }
        } else if (amsUnitCount < currentAms.length) {
          const toDelete = currentAms.slice(amsUnitCount).map((u) => u.id);
          await tx.amsUnit.deleteMany({ where: { id: { in: toDelete } } });
        }
      }

      return tx.printer.update({
        where: { id },
        data: {
          ...fields,
          ...(isDefault !== undefined ? { isDefault } : {}),
        },
        include: { amsUnits: { include: { slots: true } } },
      });
    });

    return NextResponse.json(serializePrinter(updated));
  } catch (err) {
    return handleApiError(err, 'Yazıcı güncellenirken bir hata oluştu.');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const existing = await prisma.printer.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Yazıcı bulunamadı.' }, { status: 404 });
    }
    await prisma.printer.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err, 'Yazıcı silinirken bir hata oluştu.');
  }
}
