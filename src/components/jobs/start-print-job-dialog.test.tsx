import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDemoSeed } from '@/lib/repository/demo-seed';
import { StartPrintJobDialog } from './start-print-job-dialog';

describe('StartPrintJobDialog (Pre-Flight MRP ve Durum Geçişleri)', () => {
  it('yetersiz makarada engelleyici olmayan MRP uyarısı + CIELAB alternatif önerir ve adede göre hesaplar', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const seed = createDemoSeed();

    // spool-pla-orange sadece ~115g kalmış, 200g istiyoruz -> MRP uyarısı çıkmalı!
    const lowSpool = seed.spools.find(
      (s) => s.remainingGrams < 150 && s.status !== 'ARCHIVED',
    )!;

    render(
      <StartPrintJobDialog
        open={true}
        onClose={onClose}
        defaultTitle="Çok Renkli Test"
        defaultQuantity={1}
        defaultStatus="COMPLETED"
        projectId="proj-1"
        printerId="printer-1"
        printTimeSeconds={3600}
        unitCogs={150}
        unitSalePrice={400}
        spools={seed.spools}
        filaments={[
          {
            spoolId: lowSpool.id,
            spoolNameSnapshot: lowSpool.name,
            plannedGrams: 200,
            unitCostPerGram: 0.65,
          },
        ]}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText(/Pre-Flight Stok Uyarısı/i)).toBeInTheDocument();
    expect(screen.getByText(/Önerilen alternatif:/i)).toBeInTheDocument();
    expect(screen.getByText(/Uyarı engelleyici değildir/i)).toBeInTheDocument();

    // Başarısız durumuna geçip %50 seç -> düşülecek gramaj 200 * 0.5 = 100g olmalı
    await user.click(screen.getByRole('button', { name: /Başarısız/i }));
    const slider = screen.getByLabelText(/Hata Anında Tamamlanma Oranı/i);
    fireEvent.change(slider, { target: { value: '50' } });
    expect(screen.getByText(/%50/)).toBeInTheDocument();

    // Formu gönder -> salePrice null, realizedCogs yarıya düşmüş olmalı
    await user.click(screen.getByRole('button', { name: /Onayla ve Stoktan Düş/i }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Çok Renkli Test',
        status: 'FAILED',
        quantity: 1,
        failureCompletionPct: 50,
        realizedCogs: 75,
        salePrice: null,
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Sıraya Al seçildiğinde stok düşümünü 0g gösterir ve QUEUED iş emri gönderir', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <StartPrintJobDialog
        open={true}
        onClose={vi.fn()}
        defaultTitle="Stok Tamamlama"
        defaultQuantity={3}
        defaultStatus="QUEUED"
        printTimeSeconds={1800}
        unitCogs={100}
        unitSalePrice={300}
        filaments={[
          {
            spoolId: null,
            spoolNameSnapshot: 'PLA',
            plannedGrams: 50,
            unitCostPerGram: 0.7,
          },
        ]}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText(/şimdi stok düşülmez/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /İş Emrini Aç/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'QUEUED',
        quantity: 3,
        salePrice: null,
      }),
    );
  });
});
