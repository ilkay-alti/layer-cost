import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import {
  serializeJob,
  serializePartnerDelivery,
  serializePartnerStock,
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
      include: { filaments: true, bomItems: true, group: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'Bu QR koda ait parça bulunamadı.' }, { status: 404 });
    }

    const [activeJobs, partnerStocks, activeDeliveries, recentTxs] = await Promise.all([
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
        include: { partner: { select: { name: true } } },
      }),
      prisma.partnerDelivery.findMany({
        where: {
          userId: authResult.userId,
          status: { in: ['PREPARING', 'IN_TRANSIT'] },
          items: { some: { projectId: project.id } },
        },
        include: { items: true, partner: { select: { name: true } } },
        orderBy: { deliveryDate: 'desc' },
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
      partnerDistributions: partnerStocks.map((s) =>
        serializePartnerStock({ ...s, project: { name: s.partner.name } }),
      ),
      activeDeliveries: activeDeliveries.map(serializePartnerDelivery),
      recentTransactions: recentTxs.map(serializeProductStockTx),
    });
  } catch (err) {
    return handleApiError(err, 'Parça QR bilgisi yüklenirken bir hata oluştu.');
  }
}
