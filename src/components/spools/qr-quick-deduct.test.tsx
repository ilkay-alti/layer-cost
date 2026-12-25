import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QrQuickDeduct } from './qr-quick-deduct';
import type { SpoolDTO } from '@/lib/repository/types';

function makeSpool(remainingGrams: number, status: SpoolDTO['status']): SpoolDTO {
  return {
    id: 'sp-test',
    qrToken: 'LC-TEST-01',
    brand: 'Porima',
    name: 'Test PLA Turuncu',
    material: 'PLA',
    subtype: null,
    colorHex: '#F97316',
    colorName: 'Turuncu',
    diameterMm: 1.75,
    initialWeightGrams: 1000,
    remainingGrams,
    tareWeightGrams: 200,
    purchasePrice: 550,
    lowStockThresholdGrams: 150,
    status,
    notes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('QrQuickDeduct mobil hızlı düşüm bileşeni', () => {
  it('hızlı düşüm butonlarıyla kalan gramajı ve kritik/tükendi durumunu günceller', async () => {
    const user = userEvent.setup();
    let current = makeSpool(170, 'ACTIVE');

    render(
      <QrQuickDeduct
        initialSpool={current}
        printers={[]}
        onDeduct={async (grams) => {
          const next = Math.max(0, current.remainingGrams - grams);
          const status = next === 0 ? 'EMPTY' : next <= 150 ? 'LOW' : 'ACTIVE';
          current = makeSpool(next, status);
          return current;
        }}
        onWeighIn={async (gross, tare = 0) => {
          const next = Math.max(0, gross - tare);
          current = makeSpool(next, next === 0 ? 'EMPTY' : next <= 150 ? 'LOW' : 'ACTIVE');
          return current;
        }}
        onMarkEmpty={async () => {
          current = makeSpool(0, 'EMPTY');
          return current;
        }}
        onAssignAms={async () => {}}
      />,
    );

    expect(screen.getByTestId('qr-remaining')).toHaveTextContent('170 g');
    expect(screen.getByText('Aktif')).toBeInTheDocument();

    // 170g - 50g = 120g => Kritik Stok
    await user.click(screen.getByRole('button', { name: '-50g' }));
    expect(await screen.findByTestId('qr-remaining')).toHaveTextContent('120 g');
    expect(screen.getByText('Kritik Stok')).toBeInTheDocument();

    // Makara tükendi işaretle => 0 g / Tükendi
    await user.click(screen.getByRole('button', { name: /Makara Tükendi İşaretle/i }));
    expect(await screen.findByTestId('qr-remaining')).toHaveTextContent('0 g');
    expect(screen.getByText('Tükendi')).toBeInTheDocument();
  });
});
