export interface PricingChannelPreset {
  id: string;
  label: string;
  subtitle: string;
  commissionPct: number;
  feeOnGross: boolean;
}

export interface ChannelPricingRow {
  id: string;
  label: string;
  subtitle: string;
  commissionPct: number;
  feeOnGross: boolean;
  isValid: boolean;
  suggestedNetPrice: number;
  suggestedGrossPrice: number;
  commissionAmount: number;
  vatAmount: number;
  netProfit: number;
  effectiveMarginPct: number;
}

export const DEFAULT_PRICING_CHANNELS: PricingChannelPreset[] = [
  {
    id: 'direct',
    label: 'Doğrudan Satış',
    subtitle: 'Web / Instagram DM / Atölye',
    commissionPct: 0,
    feeOnGross: true,
  },
  {
    id: 'etsy',
    label: 'Etsy / Online',
    subtitle: '%15 brüt komisyon + ödeme',
    commissionPct: 15,
    feeOnGross: true,
  },
  {
    id: 'trendyol',
    label: 'Trendyol / HB',
    subtitle: '%20 pazaryeri komisyonu',
    commissionPct: 20,
    feeOnGross: true,
  },
  {
    id: 'consignment',
    label: 'Konsinye / Bayi',
    subtitle: '%25 mağaza raf payı (KDV hariç)',
    commissionPct: 25,
    feeOnGross: false,
  },
];

export function calculateChannelPricing(input: {
  totalCogs: number;
  targetProfitMarginPct: number;
  vatPct: number;
  channels?: PricingChannelPreset[];
}): ChannelPricingRow[] {
  const cogs = Math.max(0, input.totalCogs);
  const m = Math.max(0, input.targetProfitMarginPct) / 100;
  const v = Math.max(0, input.vatPct) / 100;
  const channels = input.channels ?? DEFAULT_PRICING_CHANNELS;

  return channels.map((ch) => {
    const k = Math.max(0, ch.commissionPct) / 100;
    const denom = ch.feeOnGross ? 1 - m - k * (1 + v) : 1 - m - k;

    if (denom <= 0.0001) {
      return {
        id: ch.id,
        label: ch.label,
        subtitle: ch.subtitle,
        commissionPct: ch.commissionPct,
        feeOnGross: ch.feeOnGross,
        isValid: false,
        suggestedNetPrice: 0,
        suggestedGrossPrice: 0,
        commissionAmount: 0,
        vatAmount: 0,
        netProfit: 0,
        effectiveMarginPct: 0,
      };
    }

    const suggestedNetPrice = cogs / denom;
    const suggestedGrossPrice = suggestedNetPrice * (1 + v);
    const vatAmount = suggestedGrossPrice - suggestedNetPrice;
    const commissionAmount = ch.feeOnGross ? suggestedGrossPrice * k : suggestedNetPrice * k;
    const netProfit = suggestedNetPrice - cogs - commissionAmount;
    const effectiveMarginPct =
      suggestedNetPrice > 0 ? (netProfit / suggestedNetPrice) * 100 : 0;

    return {
      id: ch.id,
      label: ch.label,
      subtitle: ch.subtitle,
      commissionPct: ch.commissionPct,
      feeOnGross: ch.feeOnGross,
      isValid: true,
      suggestedNetPrice: Number(suggestedNetPrice.toFixed(2)),
      suggestedGrossPrice: Number(suggestedGrossPrice.toFixed(2)),
      commissionAmount: Number(commissionAmount.toFixed(2)),
      vatAmount: Number(vatAmount.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      effectiveMarginPct: Number(effectiveMarginPct.toFixed(1)),
    };
  });
}
