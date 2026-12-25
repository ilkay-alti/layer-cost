import { formatCurrency, type CurrencyCode } from '@/lib/format';

export interface CustomerQuoteInput {
  projectName: string;
  customerName?: string;
  quantity: number;
  unitGrossPrice: number;
  vatPct: number;
  currency: CurrencyCode;
  estimatedLeadDays: number;
  materialsSummary: string[];
  notes?: string;
}

export function formatCustomerQuoteText(input: CustomerQuoteInput): string {
  const qty = Math.max(1, Math.round(input.quantity));
  const totalGross = input.unitGrossPrice * qty;
  const greeting = input.customerName?.trim()
    ? `Sayın ${input.customerName.trim()},`
    : 'Merhaba,';

  const lines = [
    greeting,
    '',
    `3D Baskı Fiyat Teklifiniz — ${input.projectName}`,
    '────────────────────────────',
    `• Adet: ${qty} adet`,
    `• Materyal / Renk: ${input.materialsSummary.length > 0 ? input.materialsSummary.join(', ') : 'Standart filament'}`,
    `• Birim Fiyat (KDV %${input.vatPct} dahil): ${formatCurrency(input.unitGrossPrice, input.currency)}`,
    `• Toplam Tutar: ${formatCurrency(totalGross, input.currency)}`,
    `• Tahmini Teslim Süresi: ${Math.max(1, Math.round(input.estimatedLeadDays))} iş günü`,
  ];

  if (input.notes?.trim()) {
    lines.push(`• Not: ${input.notes.trim()}`);
  }

  lines.push('', 'Onayınız halinde üretime hemen başlayabiliriz.');
  return lines.join('\n');
}
