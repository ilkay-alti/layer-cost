import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import {
  serializeJob,
  serializeProductStockTx,
  serializeProject,
} from '@/lib/services/serializers';

export async function GET(
  _request: Request,
  context: { params: Promise<{ qrToken: string }> },
) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { qrToken } = await context.params;

  try {
    const project = await prisma.project.findFirst({
      where: { qrToken, userId: authResult.userId },
      include: { filaments: true, bomItems: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'Bu QR koda ait parça bulunamadı.' }, { status: 404 });
    }

    const [activeJobs, partnerStocks, recentTxs] = await Promise.all([
      prisma.printJob.findMany({
        where: {
          userId: authResult.userId,
          projectId: project.id,
          status: { in: ['PRINTING', 'QUEUED'] },
        },
        include: { spoolUsages: true },
        orderBy: [{ status: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.partnerProductStock.findMany({
        where: { userId: authResult.userId, projectId: project.id },
        select: { quantity: true },
      }),
      prisma.productStockTransaction.findMany({
        where: { userId: authResult.userId, projectId: project.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    return NextResponse.json({
      project: serializeProject(project),
      activeJobs: activeJobs.map(serializeJob),
      partnerStockQty: partnerStocks.reduce((sum, s) => sum + s.quantity, 0),
      recentTransactions: recentTxs.map(serializeProductStockTx),
    });
  } catch (err) {
    return handleApiError(err, 'Parça QR bilgisi yüklenirken bir hata oluştu.');
  }
}
