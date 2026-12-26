import { describe, expect, it } from 'vitest';
import { calculateChannelPricing } from './channels';

describe('Çok Kanallı Fiyatlama Motoru (calculateChannelPricing)', () => {
  it('aynı hedef kâr marjını koruyarak 4 satış kanalı için doğru brüt fiyat ve net kâr hesaplar', () => {
    const rows = calculateChannelPricing({
      totalCogs: 100,
      targetProfitMarginPct: 35,
      vatPct: 20,
    });

    expect(rows).toHaveLength(4);
    const direct = rows.find((r) => r.id === 'direct')!;
    const trendyol = rows.find((r) => r.id === 'trendyol')!;
    const consignment = rows.find((r) => r.id === 'consignment')!;

    expect(direct.isValid).toBe(true);
    expect(direct.commissionAmount).toBe(0);
    expect(direct.effectiveMarginPct).toBeCloseTo(35, 1);

    // Trendyol komisyonu (%20 brüt) nedeniyle brüt fiyat doğrudan satıştan belirgin şekilde yüksek olmalı
    expect(trendyol.isValid).toBe(true);
    expect(trendyol.suggestedGrossPrice).toBeGreaterThan(direct.suggestedGrossPrice);
    // Cebirsel özdeşlik: netPrice - cogs - commission = netProfit ve netProfit / netPrice ~= %35
    expect(trendyol.effectiveMarginPct).toBeCloseTo(35, 1);

    // Konsinye (net fiyat üzerinden %25): denom = 1 - 0.35 - 0.25 = 0.40 => netPrice = 250
    expect(consignment.isValid).toBe(true);
    expect(consignment.suggestedNetPrice).toBe(250);
    expect(consignment.suggestedGrossPrice).toBe(300);
    expect(consignment.commissionAmount).toBe(62.5);
    expect(consignment.netProfit).toBe(87.5);
  });

  it('geçersiz komisyon + marj toplamında NaN/Infinity üretmez, isValid: false döner', () => {
    const rows = calculateChannelPricing({
      totalCogs: 100,
      targetProfitMarginPct: 80,
      vatPct: 20,
    });

    const direct = rows.find((r) => r.id === 'direct')!;
    const trendyol = rows.find((r) => r.id === 'trendyol')!;

    expect(direct.isValid).toBe(true);
    // 0.80 + 0.20 * 1.20 = 1.04 >= 1.0
    expect(trendyol.isValid).toBe(false);
    expect(trendyol.suggestedGrossPrice).toBe(0);
    expect(Number.isFinite(trendyol.netProfit)).toBe(true);
  });
});
