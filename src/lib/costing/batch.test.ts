import { describe, expect, it } from 'vitest';
import { calculateBatchTiers } from './batch';
import type { CogsInput } from './engine';

const sampleInput: CogsInput = {
  printTimeSeconds: 7200,
  filaments: [{ modelGrams: 80, flushGrams: 10, pricePerKg: 600 }],
  printer: {
    powerWatts: 120,
    purchasePrice: 45000,
    lifespanHours: 3000,
    maintenancePerHour: 4,
  },
  electricityRatePerKwh: 3.5,
  failureRatePct: 10,
  laborMinutes: 15, // 10 dk kurulum + 5 dk parça başı veya setupMinutes ayrı
  hourlyLaborRate: 240,
  bomItems: [{ quantity: 1, unitCost: 12 }],
  targetProfitMarginPct: 35,
  marketplaceFeePct: 15,
  vatPct: 20,
  marketplaceFeeOnGross: true,
};

describe('Toplu üretim (Batch Pricing) motoru', () => {
  it('adet arttıkça tek seferlik hazırlık süresi bölündüğü için birim COGS ve satış fiyatı düşer', () => {
    const tiers = calculateBatchTiers(sampleInput, [1, 5, 10, 25], {
      oneTimeSetupMinutes: 12,
    });

    expect(tiers).toHaveLength(4);
    expect(tiers[0]?.quantity).toBe(1);
    expect(tiers[0]?.savingsPct).toBeCloseTo(0, 4);

    // 5, 10 ve 25 adetlik basamaklarda birim maliyet ve birim satış fiyatı kademeli düşer
    expect(tiers[1]!.unitCogs).toBeLessThan(tiers[0]!.unitCogs);
    expect(tiers[2]!.unitCogs).toBeLessThan(tiers[1]!.unitCogs);
    expect(tiers[3]!.unitCogs).toBeLessThan(tiers[2]!.unitCogs);

    expect(tiers[3]!.unitGrossPrice).toBeLessThan(tiers[0]!.unitGrossPrice);
    expect(tiers[3]!.savingsPct).toBeGreaterThan(0);
    expect(tiers[3]!.totalGrossPrice).toBeCloseTo(tiers[3]!.unitGrossPrice * 25, 2);
    expect(tiers[3]!.totalNetProfit).toBeCloseTo(tiers[3]!.unitNetProfit * 25, 2);
  });

  it('geçersiz fiyatlandırma oranlarında tüm basamaklar güvenli isPricingValid=false döner', () => {
    const tiers = calculateBatchTiers(
      { ...sampleInput, targetProfitMarginPct: 90, marketplaceFeePct: 20 },
      [1, 5],
      { oneTimeSetupMinutes: 10 },
    );

    expect(tiers[0]?.isPricingValid).toBe(false);
    expect(tiers[0]?.unitGrossPrice).toBe(0);
    expect(tiers[1]?.isPricingValid).toBe(false);
  });
});
