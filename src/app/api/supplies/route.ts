import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializeSupply } from '@/lib/services/serializers';
import { createSupplyItemSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const items = await prisma.supplyItem.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(items.map(serializeSupply));
  } catch (err) {
    return handleApiError(err, 'Donanım kalemleri yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createSupplyItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz donanım kalemi verisi.' },
        { status: 400 },
      );
    }

    const created = await prisma.supplyItem.create({
      data: {
        ...parsed.data,
        supplierUrl: parsed.data.supplierUrl || null,
        userId: authResult.userId,
      },
    });
    return NextResponse.json(serializeSupply(created), { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Donanım kalemi eklenirken bir hata oluştu.');
  }
}
