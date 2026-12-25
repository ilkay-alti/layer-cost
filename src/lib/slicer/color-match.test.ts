import { describe, expect, it } from 'vitest';
import { matchFilamentToSpool, type MatchableSpool } from './color-match';

const spools: MatchableSpool[] = [
  {
    id: 'pla-black',
    material: 'PLA',
    colorHex: '#18181B',
    status: 'ACTIVE',
    remainingGrams: 700,
  },
  {
    id: 'pla-orange',
    material: 'PLA',
    colorHex: '#F97316',
    status: 'LOW',
    remainingGrams: 110,
  },
  {
    id: 'petg-orange',
    material: 'PETG',
    colorHex: '#F97316',
    status: 'ACTIVE',
    remainingGrams: 800,
  },
  {
    id: 'pla-white-empty',
    material: 'PLA',
    colorHex: '#FFFFFF',
    status: 'EMPTY',
    remainingGrams: 0,
  },
  {
    id: 'pla-white-archived',
    material: 'PLA',
    colorHex: '#FFFFFF',
    status: 'ARCHIVED',
    remainingGrams: 500,
  },
  {
    id: 'pla-light-gray',
    material: 'PLA',
    colorHex: '#E2E8F0',
    status: 'ACTIVE',
    remainingGrams: 400,
  },
];

describe('CIELAB makara eşleştirme motoru', () => {
  it('aynı materyale öncelik vererek tam renk eşleşmesini bulur', () => {
    const match = matchFilamentToSpool({ material: 'PLA', colorHex: '#F97316' }, spools);
    expect(match?.id).toBe('pla-orange');

    const petgMatch = matchFilamentToSpool({ material: 'PETG', colorHex: '#F97316' }, spools);
    expect(petgMatch?.id).toBe('petg-orange');
  });

  it('birebir renk yoksa en yakın CIELAB mesafesine sahip makarayı seçer', () => {
    const match = matchFilamentToSpool({ material: 'PLA', colorHex: '#FA7A20' }, spools);
    expect(match?.id).toBe('pla-orange');
  });

  it('EMPTY ve ARCHIVED durumundaki makaraları eler', () => {
    const match = matchFilamentToSpool({ material: 'PLA', colorHex: '#FFFFFF' }, spools);
    expect(match?.id).toBe('pla-light-gray');
  });

  it('kullanılabilir makara yoksa null döner', () => {
    const match = matchFilamentToSpool(
      { material: 'PLA', colorHex: '#FFFFFF' },
      spools.filter((s) => s.status === 'EMPTY' || s.status === 'ARCHIVED'),
    );
    expect(match).toBeNull();
  });

  it('aynı materyalde hiç makara yoksa renk eşleşen başka materyalden öneri verir', () => {
    const match = matchFilamentToSpool({ material: 'ABS', colorHex: '#F97316' }, spools);
    expect(match?.id).toBe('petg-orange');
  });
});
