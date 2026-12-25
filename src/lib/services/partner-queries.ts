import { prisma } from '@/lib/prisma';
import type { PartnerDetailDTO } from '@/lib/repository/types';
import {
  serializePartnerDelivery,
  serializePartnerPayment,
  serializePartnerSale,
  serializePartnerStock,
  serializePartnerWithSummary,
} from './serializers';

export async function loadPartnerDetail(
  userId: string,
  partnerId: string,
): Promise<PartnerDetailDTO | null> {
  const partner = await prisma.salesPartner.findFirst({
    where: { id: partnerId, userId },
    include: {
      stocks: {
        include: { project: { select: { name: true } } },
        orderBy: { updatedAt: 'desc' },
      },
      deliveries: { include: { items: true }, orderBy: { deliveryDate: 'desc' } },
      sales: { orderBy: { soldAt: 'desc' } },
      payments: { orderBy: { paidAt: 'desc' } },
    },
  });

  if (!partner) return null;

  return {
    partner: serializePartnerWithSummary(partner),
    stocks: partner.stocks.map(serializePartnerStock),
    deliveries: partner.deliveries.map(serializePartnerDelivery),
    sales: partner.sales.map(serializePartnerSale),
    payments: partner.payments.map(serializePartnerPayment),
  };
}
