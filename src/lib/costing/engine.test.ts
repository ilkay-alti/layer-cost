import { describe, expect, it } from 'vitest';
import { calculateCogs, type CogsInput } from './engine';

const baseInput: CogsInput = {
  printTimeSeconds: 7200, // 2 saat
  filaments: [
    {
      modelGrams: 80,
      flushGrams: 20, // toplam 100g
      pricePerKg: 600, // 0.60 TL/g -> 60 TL
    },
  ],
  printer: {
    powerWatts: 150, // 0.15 kW * 2 saat = 0.30 kWh
    purchasePrice: 30000,
    lifespanHours: 3000, // 10 TL/saat * 2 = 20 TL
    maintenancePerHour: 5, // 5 TL/saat * 2 = 10 TL
  },
  electricityRatePerKwh: 4, // 0.30 * 4 = 1.20 TL
  failureRatePct: 10, // C_print = 60 + 1.2 + 30 = 91.20 -> C_fail = 91.2 * 0.1 / 0.9 = 10.1333...
  laborMinutes: 15, // 0.25 saat
  hourlyLaborRate: 200, // 50 TL
  bomItems: [
    { quantity: 2, unitCost: 10 }, // 20 TL
    { quantity: 1, unitCost: 15 }, // 15 TL
  ], // toplam 35 TL
  targetProfitMarginPct: 30,
  marketplaceFeePct: 10,
  vatPct: 20,
  marketplaceFeeOnGross: true,
};

describe('7 kalemli COGS ve fiyatlandırma motoru', () => {
  it('7 maliyet kalemini ve ara toplamları doğru hesaplar', () => {
    const result = calculateCogs(baseInput);

    expect(result.filamentCost).toBeCloseTo(60, 4);
    expect(result.modelWeightGrams).toBeCloseTo(80, 4);
    expect(result.flushWeightGrams).toBeCloseTo(20, 4);
    expect(result.totalWeightGrams).toBeCloseTo(100, 4);
    expect(result.electricityCost).toBeCloseTo(1.2, 4);
    expect(result.energyKwh).toBeCloseTo(0.3, 4);
    expect(result.depreciationCost).toBeCloseTo(20, 4);
    expect(result.maintenanceCost).toBeCloseTo(10, 4);
    expect(result.machineCost).toBeCloseTo(30, 4);
    expect(result.printRiskCost).toBeCloseTo(91.2, 4);
    expect(result.failureBufferCost).toBeCloseTo(91.2 * (0.1 / 0.9), 4);
    expect(result.laborCost).toBeCloseTo(50, 4);
    expect(result.bomCost).toBeCloseTo(35, 4);

    const expectedCogs = 91.2 / 0.9 + 50 + 35;
    expect(result.totalCogs).toBeCloseTo(expectedCogs, 4);
  });

  it('brüt satış üzerinden pazaryeri komisyonu özdeşliğini korur', () => {
    const result = calculateCogs(baseInput);
    expect(result.isPricingValid).toBe(true);
    expect(result.pricingError).toBeNull();

    // P_net - k * P_gross - COGS === m * P_net
    const netAfterFeeAndCogs =
      result.suggestedNetPrice - result.marketplaceFeeAmount - result.totalCogs;
    expect(netAfterFeeAndCogs).toBeCloseTo(result.netProfit, 4);
    expect(result.netProfit).toBeCloseTo(0.3 * result.suggestedNetPrice, 4);
    expect(result.suggestedGrossPrice).toBeCloseTo(result.suggestedNetPrice * 1.2, 4);
    expect(result.vatAmount).toBeCloseTo(result.suggestedNetPrice * 0.2, 4);
    expect(result.marketplaceFeeAmount).toBeCloseTo(result.suggestedGrossPrice * 0.1, 4);
  });

  it('net satış üzerinden pazaryeri komisyonu özdeşliğini korur', () => {
    const result = calculateCogs({
      ...baseInput,
      marketplaceFeeOnGross: false,
    });
    expect(result.isPricingValid).toBe(true);
    expect(result.marketplaceFeeAmount).toBeCloseTo(result.suggestedNetPrice * 0.1, 4);
    expect(result.netProfit).toBeCloseTo(0.3 * result.suggestedNetPrice, 4);
    expect(result.suggestedNetPrice).toBeCloseTo(result.totalCogs / (1 - 0.3 - 0.1), 4);
  });

  it('marj + komisyon*(1+KDV) >= %100 olduğunda NaN/Infinity yerine geçersizlik döner', () => {
    const result = calculateCogs({
      ...baseInput,
      targetProfitMarginPct: 75,
      marketplaceFeePct: 25,
      vatPct: 20, // 0.75 + 0.25 * 1.2 = 1.05 >= 1
      marketplaceFeeOnGross: true,
    });

    expect(result.isPricingValid).toBe(false);
    expect(result.pricingError).toBeTruthy();
    expect(Number.isFinite(result.suggestedNetPrice)).toBe(true);
    expect(Number.isFinite(result.suggestedGrossPrice)).toBe(true);
    expect(result.suggestedNetPrice).toBe(0);
    expect(result.suggestedGrossPrice).toBe(0);
  });

  it('hata payı %50 üzerindeyse veya negatifse geçersizlik döner ve %0 hata payında 0 ek maliyet yazar', () => {
    const zeroFail = calculateCogs({ ...baseInput, failureRatePct: 0 });
    expect(zeroFail.failureBufferCost).toBe(0);
    expect(zeroFail.isPricingValid).toBe(true);

    const tooHighFail = calculateCogs({ ...baseInput, failureRatePct: 100 });
    expect(tooHighFail.isPricingValid).toBe(false);
    expect(Number.isFinite(tooHighFail.failureBufferCost)).toBe(true);
    expect(Number.isFinite(tooHighFail.totalCogs)).toBe(true);
  });

  it('çoklu filament ve sıfır süre/ömür sınır durumlarında güvenli çalışır', () => {
    const result = calculateCogs({
      ...baseInput,
      printTimeSeconds: 0,
      printer: {
        powerWatts: 100,
        purchasePrice: 50000,
        lifespanHours: 0, // sıfıra bölünme koruması
        maintenancePerHour: 5,
      },
      filaments: [
        { modelGrams: 40, flushGrams: 10, pricePerKg: 500 }, // 25 TL
        { modelGrams: 25, flushGrams: 5, pricePerKg: 800 }, // 24 TL
      ],
      bomItems: [],
      laborMinutes: 0,
    });

    expect(result.filamentCost).toBeCloseTo(49, 4);
    expect(result.depreciationCost).toBe(0);
    expect(result.electricityCost).toBe(0);
    expect(result.laborCost).toBe(0);
    expect(result.bomCost).toBe(0);
    expect(Number.isFinite(result.totalCogs)).toBe(true);
  });
});
