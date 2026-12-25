import { calculateCogs, type CogsInput } from './engine';

export interface BatchTierOptions {
  /** Sipariş başına tek seferlik dilimleme, tabla hazırlığı ve kurulum süresi (dk) */
  oneTimeSetupMinutes?: number;
}

export interface BatchTierResult {
  quantity: number;
  unitCogs: number;
  totalCogs: number;
  unitGrossPrice: number;
  totalGrossPrice: number;
  unitNetProfit: number;
  totalNetProfit: number;
  savingsPct: number;
  isPricingValid: boolean;
}

export function calculateBatchTiers(
  baseInput: CogsInput,
  quantities: number[] = [1, 5, 10, 25],
  options: BatchTierOptions = {},
): BatchTierResult[] {
  const setupMinutes = Math.max(
    0,
    options.oneTimeSetupMinutes ?? Math.min(10, Math.round(baseInput.laborMinutes * 0.6)),
  );
  const perUnitLabor = Math.max(0, baseInput.laborMinutes - setupMinutes);

  const singleResult = calculateCogs({
    ...baseInput,
    laborMinutes: perUnitLabor + setupMinutes,
  });

  return quantities.map((rawQty) => {
    const quantity = Math.max(1, Math.round(rawQty));
    const amortizedLabor = perUnitLabor + setupMinutes / quantity;
    const unit = calculateCogs({
      ...baseInput,
      laborMinutes: amortizedLabor,
    });

    const savingsPct =
      singleResult.isPricingValid && singleResult.suggestedGrossPrice > 0 && unit.isPricingValid
        ? Math.max(
            0,
            ((singleResult.suggestedGrossPrice - unit.suggestedGrossPrice) /
              singleResult.suggestedGrossPrice) *
              100,
          )
        : 0;

    return {
      quantity,
      unitCogs: unit.totalCogs,
      totalCogs: unit.totalCogs * quantity,
      unitGrossPrice: unit.suggestedGrossPrice,
      totalGrossPrice: unit.suggestedGrossPrice * quantity,
      unitNetProfit: unit.netProfit,
      totalNetProfit: unit.netProfit * quantity,
      savingsPct,
      isPricingValid: unit.isPricingValid,
    };
  });
}
