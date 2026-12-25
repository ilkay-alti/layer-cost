export interface CogsFilamentInput {
  modelGrams: number;
  flushGrams?: number;
  pricePerKg: number;
}

export interface CogsPrinterInput {
  powerWatts: number;
  purchasePrice: number;
  lifespanHours: number;
  maintenancePerHour: number;
}

export interface CogsBomItemInput {
  quantity: number;
  unitCost: number;
}

export interface CogsInput {
  printTimeSeconds: number;
  filaments: CogsFilamentInput[];
  printer: CogsPrinterInput;
  electricityRatePerKwh: number;
  failureRatePct: number;
  laborMinutes: number;
  hourlyLaborRate: number;
  bomItems: CogsBomItemInput[];
  targetProfitMarginPct: number;
  marketplaceFeePct: number;
  vatPct: number;
  marketplaceFeeOnGross: boolean;
}

export interface CogsResult {
  // Gramaj & süre özeti
  printHours: number;
  energyKwh: number;
  modelWeightGrams: number;
  flushWeightGrams: number;
  totalWeightGrams: number;

  // 7 kalemli maliyet kırılımı
  filamentCost: number;
  electricityCost: number;
  depreciationCost: number;
  maintenanceCost: number;
  machineCost: number;
  printRiskCost: number;
  failureBufferCost: number;
  laborCost: number;
  bomCost: number;
  totalCogs: number;

  // Fiyatlandırma çıktıları
  isPricingValid: boolean;
  pricingError: string | null;
  suggestedNetPrice: number;
  suggestedGrossPrice: number;
  marketplaceFeeAmount: number;
  vatAmount: number;
  netProfit: number;
  effectiveMarginPct: number;
}

function clampNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function calculateCogs(input: CogsInput): CogsResult {
  const printHours = clampNonNegative(input.printTimeSeconds) / 3600;

  let modelWeightGrams = 0;
  let flushWeightGrams = 0;
  let filamentCost = 0;

  for (const filament of input.filaments) {
    const modelG = clampNonNegative(filament.modelGrams);
    const flushG = clampNonNegative(filament.flushGrams ?? 0);
    const pricePerKg = clampNonNegative(filament.pricePerKg);
    modelWeightGrams += modelG;
    flushWeightGrams += flushG;
    filamentCost += ((modelG + flushG) / 1000) * pricePerKg;
  }

  const totalWeightGrams = modelWeightGrams + flushWeightGrams;
  const powerKw = clampNonNegative(input.printer.powerWatts) / 1000;
  const energyKwh = printHours * powerKw;
  const electricityCost = energyKwh * clampNonNegative(input.electricityRatePerKwh);

  const lifespanHours = clampNonNegative(input.printer.lifespanHours);
  const depreciationPerHour =
    lifespanHours > 0 ? clampNonNegative(input.printer.purchasePrice) / lifespanHours : 0;
  const depreciationCost = printHours * depreciationPerHour;
  const maintenanceCost = printHours * clampNonNegative(input.printer.maintenancePerHour);
  const machineCost = depreciationCost + maintenanceCost;

  const printRiskCost = filamentCost + electricityCost + machineCost;

  const rawFailPct = Number.isFinite(input.failureRatePct) ? input.failureRatePct : 0;
  const isFailureRateValid = rawFailPct >= 0 && rawFailPct <= 50;
  const failRatio = isFailureRateValid ? rawFailPct / 100 : 0;
  const failureBufferCost = isFailureRateValid
    ? printRiskCost * (failRatio / (1 - failRatio))
    : 0;

  const laborCost =
    (clampNonNegative(input.laborMinutes) / 60) * clampNonNegative(input.hourlyLaborRate);

  const bomCost = input.bomItems.reduce((sum, item) => {
    return sum + clampNonNegative(item.quantity) * clampNonNegative(item.unitCost);
  }, 0);

  const totalCogs = printRiskCost + failureBufferCost + laborCost + bomCost;

  if (!isFailureRateValid) {
    return {
      printHours,
      energyKwh,
      modelWeightGrams,
      flushWeightGrams,
      totalWeightGrams,
      filamentCost,
      electricityCost,
      depreciationCost,
      maintenanceCost,
      machineCost,
      printRiskCost,
      failureBufferCost: 0,
      laborCost,
      bomCost,
      totalCogs,
      isPricingValid: false,
      pricingError: 'Hata payı %0 ile %50 arasında olmalıdır.',
      suggestedNetPrice: 0,
      suggestedGrossPrice: 0,
      marketplaceFeeAmount: 0,
      vatAmount: 0,
      netProfit: 0,
      effectiveMarginPct: 0,
    };
  }

  const marginRatio = clampNonNegative(input.targetProfitMarginPct) / 100;
  const feeRatio = clampNonNegative(input.marketplaceFeePct) / 100;
  const vatRatio = clampNonNegative(input.vatPct) / 100;

  const denominator = input.marketplaceFeeOnGross
    ? 1 - marginRatio - feeRatio * (1 + vatRatio)
    : 1 - marginRatio - feeRatio;

  if (denominator <= 0.0001) {
    const label = input.marketplaceFeeOnGross
      ? 'Hedef kâr marjı + brüt pazaryeri komisyonu (KDV dahil) %100 veya üzerine çıkamaz.'
      : 'Hedef kâr marjı + net pazaryeri komisyonu %100 veya üzerine çıkamaz.';
    return {
      printHours,
      energyKwh,
      modelWeightGrams,
      flushWeightGrams,
      totalWeightGrams,
      filamentCost,
      electricityCost,
      depreciationCost,
      maintenanceCost,
      machineCost,
      printRiskCost,
      failureBufferCost,
      laborCost,
      bomCost,
      totalCogs,
      isPricingValid: false,
      pricingError: label,
      suggestedNetPrice: 0,
      suggestedGrossPrice: 0,
      marketplaceFeeAmount: 0,
      vatAmount: 0,
      netProfit: 0,
      effectiveMarginPct: 0,
    };
  }

  const suggestedNetPrice = totalCogs / denominator;
  const suggestedGrossPrice = suggestedNetPrice * (1 + vatRatio);
  const vatAmount = suggestedGrossPrice - suggestedNetPrice;
  const marketplaceFeeAmount = input.marketplaceFeeOnGross
    ? suggestedGrossPrice * feeRatio
    : suggestedNetPrice * feeRatio;
  const netProfit = suggestedNetPrice - marketplaceFeeAmount - totalCogs;
  const effectiveMarginPct = suggestedNetPrice > 0 ? (netProfit / suggestedNetPrice) * 100 : 0;

  return {
    printHours,
    energyKwh,
    modelWeightGrams,
    flushWeightGrams,
    totalWeightGrams,
    filamentCost,
    electricityCost,
    depreciationCost,
    maintenanceCost,
    machineCost,
    printRiskCost,
    failureBufferCost,
    laborCost,
    bomCost,
    totalCogs,
    isPricingValid: true,
    pricingError: null,
    suggestedNetPrice,
    suggestedGrossPrice,
    marketplaceFeeAmount,
    vatAmount,
    netProfit,
    effectiveMarginPct,
  };
}
