import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import {
  serializeJob,
  serializePartnerDelivery,
  serializePartnerWithSummary,
  serializePrinter,
  serializeProject,
  serializeSettings,
  serializeSpool,
  serializeSupply,
} from '@/lib/services/serializers';
import type { DashboardDatasetDTO, UserSettingsDTO } from '@/lib/repository/types';

const FALLBACK_SETTINGS: UserSettingsDTO = {
  currency: 'TRY',
  electricityRatePerKwh: 3.5,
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
    const [settings, spools, printers, jobs, projects, partners, deliveries, supplies] =
      await Promise.all([
        prisma.userSettings.findUnique({ where: { userId } }),
        prisma.spool.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
        prisma.printer.findMany({
          where: { userId },
          include: { amsUnits: { include: { slots: true } } },
          orderBy: { createdAt: 'asc' },
        }),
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
        prisma.supplyItem.findMany({ where: { userId }, orderBy: { name: 'asc' } }),
      ]);

    const payload: DashboardDatasetDTO = {
      settings: settings ? serializeSettings(settings) : FALLBACK_SETTINGS,
      spools: spools.map(serializeSpool),
      printers: printers.map(serializePrinter),
      jobs: jobs.map(serializeJob),
      projects: projects.map(serializeProject),
      partners: partners.map(serializePartnerWithSummary),
      deliveries: deliveries.map(serializePartnerDelivery),
      supplies: supplies.map(serializeSupply),
    };

    return NextResponse.json(payload);
  } catch (err) {
    return handleApiError(err, 'Kontrol paneli verileri yüklenirken bir hata oluştu.');
  }
}
