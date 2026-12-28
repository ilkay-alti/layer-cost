import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { createPrismaProductionAdapter } from '@/lib/services/prisma-production-adapter';
import { adjustProductStock } from '@/lib/services/production-partner-service';
import { serializeProductStockTx, serializeProject } from '@/lib/services/serializers';
import { adjustProductStockSchema } from '@/lib/validators/schemas';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const project = await prisma.project.findFirst({
      where: { id, userId: authResult.userId },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'Parça bulunamadı.' }, { status: 404 });
    }
    const txs = await prisma.productStockTransaction.findMany({
      where: { projectId: id, userId: authResult.userId },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(txs.map(serializeProductStockTx));
  } catch (err) {
    return handleApiError(err, 'Mamul stok geçmişi yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = adjustProductStockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz stok düzenleme verisi.' },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const db = createPrismaProductionAdapter(tx);
      await adjustProductStock(db, authResult.userId, id, parsed.data);
      const updatedProject = await tx.project.findUniqueOrThrow({
        where: { id },
        include: { filaments: true, bomItems: true, group: true },
      });
      const latestTx = await tx.productStockTransaction.findFirstOrThrow({
        where: { projectId: id, userId: authResult.userId },
        orderBy: { createdAt: 'desc' },
      });
      return {
        project: serializeProject(updatedProject),
        transaction: serializeProductStockTx(latestTx),
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err, 'Mamul stok güncellenirken bir hata oluştu.');
  }
}
