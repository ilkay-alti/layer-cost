import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { handleQrQuickAction } from '@/lib/services/inventory-service';
import { createPrismaInventoryAdapter } from '@/lib/services/prisma-inventory-adapter';
import { serializePrinter, serializeSpool } from '@/lib/services/serializers';
import { qrQuickActionSchema } from '@/lib/validators/schemas';

export async function GET(
  _request: Request,
  context: { params: Promise<{ qrToken: string }> },
) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { qrToken } = await context.params;

  try {
    const spool = await prisma.spool.findFirst({
      where: { qrToken, userId: authResult.userId },
    });
    if (!spool) {
      return NextResponse.json({ error: 'Bu QR koda ait makara bulunamadı.' }, { status: 404 });
    }
    return NextResponse.json(serializeSpool(spool));
  } catch (err) {
    return handleApiError(err, 'QR makara bilgisi yüklenirken bir hata oluştu.');
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ qrToken: string }> },
) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { qrToken } = await context.params;

  try {
    const body = await request.json();
    const parsed = qrQuickActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz QR işlemi.' },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const db = createPrismaInventoryAdapter(tx);
      const updatedServiceSpool = await handleQrQuickAction(
        db,
        authResult.userId,
        qrToken,
        parsed.data,
      );
      const spool = await tx.spool.findUniqueOrThrow({ where: { id: updatedServiceSpool.id } });
      if (parsed.data.action === 'ASSIGN_AMS') {
        const printers = await tx.printer.findMany({
          where: { userId: authResult.userId },
          include: { amsUnits: { include: { slots: true } } },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        });
        return {
          spool: serializeSpool(spool),
          printers: printers.map(serializePrinter),
        };
      }
      return { spool: serializeSpool(spool) };
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err, 'QR işlemi uygulanırken bir hata oluştu.');
  }
}
