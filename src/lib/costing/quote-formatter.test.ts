import { describe, expect, it } from 'vitest';
import { formatCustomerQuoteText } from './quote-formatter';

describe('Müşteri teklif metni biçimlendirici', () => {
  it('Türkçe temiz teklif metni üretir ve iç COGS maliyetini müşteriye sızdırmaz', () => {
    const text = formatCustomerQuoteText({
      projectName: 'Çok Renkli Masa Organizeri',
      customerName: 'Ahmet Bey',
      quantity: 5,
      unitGrossPrice: 780,
      vatPct: 20,
      currency: 'TRY',
      estimatedLeadDays: 3,
      materialsSummary: ['PLA (Kömür)', 'PLA (Turuncu)'],
      notes: 'Kargo alıcıya aittir.',
    });

    expect(text).toContain('Sayın Ahmet Bey');
    expect(text).toContain('Çok Renkli Masa Organizeri');
    expect(text).toContain('5 adet');
    expect(text).toContain('780,00');
    expect(text).toContain('3.900,00');
    expect(text).toContain('3 iş günü');
    expect(text).toContain('PLA (Kömür), PLA (Turuncu)');
    expect(text).toContain('Kargo alıcıya aittir.');
    expect(text).not.toMatch(/COGS|hata payı|amortisman|kâr marjı/i);
  });

  it('müşteri adı ve not boşsa genel selamlama kullanır', () => {
    const text = formatCustomerQuoteText({
      projectName: 'Kulaklık Askısı',
      quantity: 1,
      unitGrossPrice: 450,
      vatPct: 20,
      currency: 'TRY',
      estimatedLeadDays: 2,
      materialsSummary: ['PETG'],
    });

    expect(text).toContain('Merhaba,');
    expect(text).toContain('Kulaklık Askısı');
  });
});
