import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializePrinter } from '@/lib/services/serializers';
import { createPrinterSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const printers = await prisma.printer.findMany({
      where: { userId: authResult.userId },
      include: { amsUnits: { include: { slots: true } } },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return NextResponse.json(printers.map(serializePrinter));
  } catch (err) {
    return handleApiError(err, 'Yazıcılar yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createPrinterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz yazıcı verisi.' },
        { status: 400 },
      );
    }

    const { amsUnitCount, isDefault, ...printerFields } = parsed.data;

    const created = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.printer.updateMany({
          where: { userId: authResult.userId },
          data: { isDefault: false },
        });
      }

      const amsUnitsCreate = [
        {
          type: 'EXTERNAL' as const,
          unitIndex: 0,
          name: 'Harici Makara',
          slotCount: 1,
          slots: { create: [{ slotIndex: 1 }] },
        },
        ...Array.from({ length: amsUnitCount }, (_, idx) => ({
          type: 'AMS' as const,
          unitIndex: idx + 1,
          name: `AMS ${idx + 1}`,
          slotCount: 4,
          slots: {
            create: [1, 2, 3, 4].map((slotIndex) => ({ slotIndex })),
          },
        })),
      ];

      return tx.printer.create({
        data: {
          ...printerFields,
          userId: authResult.userId,
          isDefault: isDefault ?? false,
          amsUnits: { create: amsUnitsCreate },
        },
        include: { amsUnits: { include: { slots: true } } },
      });
    });

    return NextResponse.json(serializePrinter(created), { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Yazıcı oluşturulurken bir hata oluştu.');
  }
}
