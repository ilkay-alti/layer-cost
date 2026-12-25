export type CurrencyCode = 'USD' | 'EUR' | 'TRY' | 'GBP';

export function formatCurrency(amount: number, currency: CurrencyCode = 'TRY'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 dk';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes} dk`;
  if (minutes === 0) return `${hours} sa`;
  return `${hours} sa ${minutes} dk`;
}

export function formatGrams(grams: number): string {
  const safeGrams = Number.isFinite(grams) ? grams : 0;
  const hasFraction = Math.abs(safeGrams % 1) > 0.001;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: hasFraction ? 1 : 0,
    maximumFractionDigits: hasFraction ? 1 : 0,
  }).format(safeGrams);
  return `${formatted} g`;
}

export function formatPercent(value: number): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  const hasFraction = Math.abs(safeVal % 1) > 0.001;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: hasFraction ? 1 : 0,
    maximumFractionDigits: hasFraction ? 1 : 0,
  }).format(safeVal);
  return `%${formatted}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
