import { describe, expect, it } from 'vitest';
import { computeSpoolStatus } from './spool-status';

describe('computeSpoolStatus', () => {
  it('arşivlenmiş makarayı her koşulda ARCHIVED olarak korur', () => {
    expect(computeSpoolStatus(0, 100, 150, 'ARCHIVED')).toBe('ARCHIVED');
    expect(computeSpoolStatus(900, 100, 150, 'ARCHIVED')).toBe('ARCHIVED');
  });

  it('0 veya negatif gramajda EMPTY döner', () => {
    expect(computeSpoolStatus(0, null, 150)).toBe('EMPTY');
    expect(computeSpoolStatus(-15, 200, 150)).toBe('EMPTY');
  });

  it('özel eşik verilmişse genel eşik yerine özel eşiği kullanır', () => {
    expect(computeSpoolStatus(180, 200, 100)).toBe('LOW');
    expect(computeSpoolStatus(180, 100, 250)).toBe('ACTIVE');
  });

  it('özel eşik yoksa genel eşiğe göre LOW veya ACTIVE döner', () => {
    expect(computeSpoolStatus(150, null, 150)).toBe('LOW');
    expect(computeSpoolStatus(151, null, 150)).toBe('ACTIVE');
  });
});
