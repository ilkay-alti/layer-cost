import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { PublicCatalogDTO } from '@/lib/catalog/public-catalog';
import { PublicCatalogView } from './public-catalog-view';

const SAMPLE_CATALOG: PublicCatalogDTO = {
  slug: 'kuzey-3d',
  title: 'Kuzey 3D Atölye',
  subtitle: 'El yapımı özel tasarım ürünler',
  whatsappPhone: '05321112233',
  showPrices: true,
  showStockBadge: true,
  currency: 'TRY',
  groups: [
    {
      id: 'g-1',
      name: 'Kahve Seti',
      slug: 'kahve-seti',
      description: 'Barista aksesuarları',
      colorHex: '#F59E0B',
      itemCount: 1,
    },
    {
      id: 'g-2',
      name: 'Aydınlatma',
      slug: 'aydinlatma',
      description: null,
      colorHex: '#06B6D4',
      itemCount: 1,
    },
  ],
  tags: [
    { tag: 'kahve', count: 1 },
    { tag: 'hediyelik', count: 2 },
  ],
  items: [
    {
      id: 'p-1',
      name: 'Espresso Tamper Standı',
      description: 'Ceviz görünümlü mat stand',
      thumbnailDataUrl: null,
      group: { id: 'g-1', name: 'Kahve Seti', slug: 'kahve-seti', colorHex: '#F59E0B' },
      tags: ['kahve', 'hediyelik'],
      price: 450,
      currency: 'TRY',
      availability: 'IN_STOCK',
      colors: [{ material: 'PLA', colorHex: '#27272A' }],
    },
    {
      id: 'p-2',
      name: 'Geometrik Masa Lambası',
      description: 'Yarı saydam abajur',
      thumbnailDataUrl: null,
      group: { id: 'g-2', name: 'Aydınlatma', slug: 'aydinlatma', colorHex: '#06B6D4' },
      tags: ['hediyelik'],
      price: 890,
      currency: 'TRY',
      availability: 'MADE_TO_ORDER',
      colors: [{ material: 'PETG', colorHex: '#E2E8F0' }],
    },
  ],
};

describe('PublicCatalogView', () => {
  it('maliyet veya kâr göstermeden ürünleri listeler, grup ve etiket filtreler, modalda WhatsApp linki sunar', async () => {
    const user = userEvent.setup();
    render(<PublicCatalogView catalog={SAMPLE_CATALOG} />);

    expect(screen.getByText('Kuzey 3D Atölye')).toBeInTheDocument();
    expect(screen.getByText('Espresso Tamper Standı')).toBeInTheDocument();
    expect(screen.getByText('Geometrik Masa Lambası')).toBeInTheDocument();
    expect(screen.queryByText(/COGS/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Net Kâr/i)).not.toBeInTheDocument();

    // Grup filtresi
    await user.click(screen.getByRole('button', { name: /Kahve Seti/i }));
    expect(screen.getByText('Espresso Tamper Standı')).toBeInTheDocument();
    expect(screen.queryByText('Geometrik Masa Lambası')).not.toBeInTheDocument();

    // Ürün detay modalı ve WhatsApp linki
    await user.click(screen.getByText('Espresso Tamper Standı'));
    const dialog = screen.getByRole('dialog', { name: 'Espresso Tamper Standı' });
    expect(dialog).toBeInTheDocument();
    const waLink = screen.getByRole('link', { name: /WhatsApp ile Bilgi/i });
    expect(waLink.getAttribute('href')).toContain('https://wa.me/905321112233?text=');
  });

  it('initialGroupSlug verildiğinde ilgili koleksiyonu seçili başlatır', () => {
    render(<PublicCatalogView catalog={SAMPLE_CATALOG} initialGroupSlug="aydinlatma" />);
    expect(screen.queryByText('Espresso Tamper Standı')).not.toBeInTheDocument();
    expect(screen.getByText('Geometrik Masa Lambası')).toBeInTheDocument();
  });
});
