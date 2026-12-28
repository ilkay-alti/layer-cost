import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalculatorWorkbench } from './calculator-workbench';
import { createTestSeed } from '@/test/fixtures';

describe('CalculatorWorkbench bileşeni', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('örnek .3mf yükler, tabla değiştirir, toplu üretim/teklif sunar ve geçersiz marjda uyarır', async () => {
    const user = userEvent.setup();
    const seed = createTestSeed();
    const sampleBytes = readFileSync(
      path.resolve(process.cwd(), 'public/samples/ornek-cok-renkli.3mf'),
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () =>
          sampleBytes.buffer.slice(
            sampleBytes.byteOffset,
            sampleBytes.byteOffset + sampleBytes.byteLength,
          ),
      }),
    );

    render(
      <CalculatorWorkbench
        settings={seed.settings}
        printers={seed.printers}
        spools={seed.spools}
        supplies={seed.supplies}
        onSaveProject={async () => {}}
        onCreateJob={async () => {}}
      />,
    );

    // Örnek .3mf yükle
    await user.click(screen.getByRole('button', { name: /Örnek \.3mf Yükle/i }));
    expect(
      await screen.findByText(/Yüklü Dosya: ornek-cok-renkli\.3mf/i, {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 tabla bulundu/i)).toBeInTheDocument();

    // Toplu üretim kartı: 25 adet birim satış fiyatı 1 adetten farklı (düşük) olmalı
    expect(screen.getByTestId('batch-pricing-card')).toBeInTheDocument();
    const unitPrice1 = screen.getByTestId('batch-unit-price-1').textContent;
    const unitPrice25 = screen.getByTestId('batch-unit-price-25').textContent;
    expect(unitPrice25).not.toBe(unitPrice1);

    // Çok kanallı fiyatlama matrisi 4 kanalı da göstermeli
    const channelCard = screen.getByTestId('channel-pricing-card');
    expect(channelCard).toHaveTextContent(/Doğrudan Satış/i);
    expect(channelCard).toHaveTextContent(/Trendyol \/ HB/i);
    expect(channelCard).toHaveTextContent(/Konsinye \/ Bayi/i);

    // Müşteri Teklifi modalı iç maliyeti (COGS) gizler
    await user.click(screen.getByRole('button', { name: /Müşteri Teklifi Oluştur/i }));
    const quotePreview = await screen.findByTestId('quote-preview');
    expect(quotePreview.textContent).toContain('3D Baskı Fiyat Teklifiniz');
    expect(quotePreview.textContent).not.toContain('COGS');
    await user.click(screen.getByRole('button', { name: 'Kapat' }));

    const plate1Cogs = screen.getByTestId('total-cogs').textContent;

    // İkinci tablaya geçince maliyet değişmeli
    await user.click(screen.getByRole('button', { name: /Tabla 2:/i }));
    const plate2Cogs = screen.getByTestId('total-cogs').textContent;
    expect(plate2Cogs).not.toBe(plate1Cogs);

    // Marjı 90 yap (90 + 15*1.2 = 108% >= 100%) => kırmızı uyarı çıkmalı
    const marginInput = screen.getByLabelText(/Hedef Kâr Marjı/i);
    await user.clear(marginInput);
    await user.type(marginInput, '90');
    expect(await screen.findByRole('alert')).toHaveTextContent(/%100/i);
  }, 15_000);

  it('proje kaydederken grup oluşturup etiket ve özel katalog fiyatı gönderir', async () => {
    const user = userEvent.setup();
    const seed = createTestSeed();
    const onSaveProject = vi.fn().mockResolvedValue(undefined);
    const onCreateProjectGroup = vi.fn().mockResolvedValue({
      id: 'grp-coffee',
      name: 'Kahve Seti',
      slug: 'kahve-seti',
      description: null,
      colorHex: '#F59E0B',
      sortOrder: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    render(
      <CalculatorWorkbench
        settings={seed.settings}
        printers={seed.printers}
        spools={seed.spools}
        supplies={seed.supplies}
        projectGroups={seed.projectGroups}
        existingTags={['hediyelik']}
        onCreateProjectGroup={onCreateProjectGroup}
        onSaveProject={onSaveProject}
        onCreateJob={async () => {}}
      />,
    );

    // Satır içi hızlı grup oluştur
    await user.click(screen.getByRole('button', { name: /\+ Yeni Grup/i }));
    await user.type(screen.getByLabelText('Yeni grup adı'), 'Kahve Seti');
    await user.click(screen.getAllByRole('button', { name: /^Ekle$/i })[0]!);
    expect(onCreateProjectGroup).toHaveBeenCalledWith({
      name: 'Kahve Seti',
      colorHex: '#F59E0B',
    });

    // Etiket ekle ve öneriye tıkla
    await user.type(screen.getByLabelText(/Etiketler/i), 'kahve,');
    await user.click(screen.getByRole('button', { name: /\+ #hediyelik/i }));

    // Özel katalog fiyatı ve açıklama
    await user.type(screen.getByLabelText(/Müşteri Açıklaması/i), 'Şık barista standı');
    await user.type(screen.getByLabelText(/Özel Katalog Fiyatı/i), '499');

    await user.click(screen.getByRole('button', { name: /Projeyi Kaydet/i }));
    expect(onSaveProject).toHaveBeenCalledTimes(1);
    const payload = onSaveProject.mock.calls[0]?.[0];
    expect(payload.groupId).toBe('grp-coffee');
    expect(payload.tags).toEqual(['kahve', 'hediyelik']);
    expect(payload.isCatalogVisible).toBe(true);
    expect(payload.catalogPrice).toBe(499);
    expect(payload.catalogDescription).toBe('Şık barista standı');
  });
});
