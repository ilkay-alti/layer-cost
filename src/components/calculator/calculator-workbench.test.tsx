import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalculatorWorkbench } from './calculator-workbench';
import { createDemoSeed } from '@/lib/repository/demo-seed';

describe('CalculatorWorkbench bileşeni', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('örnek .3mf dosyasını yükler, tabla değiştirir ve geçersiz marj+komisyon uyarısını gösterir', async () => {
    const user = userEvent.setup();
    const seed = createDemoSeed();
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
    expect(await screen.findByText(/Yüklü Dosya: ornek-cok-renkli\.3mf/i)).toBeInTheDocument();
    expect(screen.getByText(/2 tabla bulundu/i)).toBeInTheDocument();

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
  });
});
