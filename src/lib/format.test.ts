import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDuration, formatGrams, formatPercent } from './format';

describe('Türkçe biçimlendirme yardımcıları', () => {
  it('para birimlerini tr-TR formatında biçimlendirir', () => {
    expect(formatCurrency(1250.5, 'TRY')).toMatch(/1\.250,50/);
    expect(formatCurrency(42.9, 'USD')).toMatch(/42,90/);
    expect(formatCurrency(19.99, 'EUR')).toMatch(/19,99/);
    expect(formatCurrency(15, 'GBP')).toMatch(/15,00/);
  });

  it('saniyeyi saat ve dakika olarak biçimlendirir', () => {
    expect(formatDuration(0)).toBe('0 dk');
    expect(formatDuration(45)).toBe('1 dk');
    expect(formatDuration(3600)).toBe('1 sa');
    expect(formatDuration(3600 * 3 + 24 * 60)).toBe('3 sa 24 dk');
    expect(formatDuration(-120)).toBe('0 dk');
  });

  it('gramaj ve yüzde değerlerini doğru biçimlendirir', () => {
    expect(formatGrams(740)).toBe('740 g');
    expect(formatGrams(42.5)).toBe('42,5 g');
    expect(formatGrams(1250)).toBe('1.250 g');
    expect(formatPercent(35.5)).toBe('%35,5');
  });
});
