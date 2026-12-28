import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import {
  serializeJob,
  serializePartnerDelivery,
  serializePartnerPayment,
  serializePartnerSale,
  serializePartnerWithSummary,
  serializeProject,
  serializeSettings,
  serializeSpool,
} from '@/lib/services/serializers';
import type { FinanceDatasetDTO, UserSettingsDTO } from '@/lib/repository/types';

const FALLBACK_SETTINGS: UserSettingsDTO = {
  currency: 'TRY',
  electricityRatePerKwh: 3.1,
  hourlyLaborRate: 250,
  defaultFailureRatePct: 10,
  defaultProfitMarginPct: 40,
  defaultMarketplaceFeePct: 15,
  defaultVatPct: 20,
  marketplaceFeeOnGross: true,
  lowStockThresholdGrams: 150,
  catalogEnabled: false,
  catalogSlug: null,
  catalogTitle: null,
  catalogSubtitle: null,
  catalogWhatsapp: null,
  catalogShowPrices: true,
  catalogShowStockBadge: true,
};

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const userId = authResult.userId;
    const [
      settings,
      jobs,
      projects,
      partners,
      deliveries,
      partnerSales,
      partnerPayments,
      spools,
    ] = await Promise.all([
      prisma.userSettings.findUnique({ where: { userId } }),
      prisma.printJob.findMany({
        where: { userId },
        include: { spoolUsages: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.project.findMany({
        where: { userId },
        include: { filaments: true, bomItems: true, group: true },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.salesPartner.findMany({
        where: { userId },
        include: { deliveries: true, sales: true, payments: true, stocks: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.partnerDelivery.findMany({
        where: { userId },
        include: { items: true, partner: { select: { name: true } } },
        orderBy: { deliveryDate: 'desc' },
      }),
      prisma.partnerSale.findMany({
        where: { userId },
        orderBy: { soldAt: 'desc' },
      }),
      prisma.partnerPayment.findMany({
        where: { userId },
        orderBy: { paidAt: 'desc' },
      }),
      prisma.spool.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const payload: FinanceDatasetDTO = {
      settings: settings ? serializeSettings(settings) : FALLBACK_SETTINGS,
      jobs: jobs.map(serializeJob),
      projects: projects.map(serializeProject),
      partners: partners.map(serializePartnerWithSummary),
      deliveries: deliveries.map(serializePartnerDelivery),
      partnerSales: partnerSales.map(serializePartnerSale),
      partnerPayments: partnerPayments.map(serializePartnerPayment),
      spools: spools.map(serializeSpool),
    };

    return NextResponse.json(payload);
  } catch (err) {
    return handleApiError(err, 'Finansal veriler yüklenirken bir hata oluştu.');
  }
}
