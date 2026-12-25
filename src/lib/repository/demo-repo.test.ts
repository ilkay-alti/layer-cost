import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoRepository } from './demo-repo';
import { thumbnailDataUrlSchema } from '@/lib/validators/schemas';

describe('DemoLocalRepository (İzole Demo Modu ve Muhasebe Kuralları)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('makara oluşturur, günceller, arşivler ve stok eşik durumunu otomatik geçirir', async () => {
    const repo = createDemoRepository();
    const created = await repo.createSpool({
      brand: 'TestMarka',
      name: 'Test Cyan PLA',
      material: 'PLA',
      colorHex: '#06B6D4',
      initialWeightGrams: 500,
      remainingGrams: 220,
      tareWeightGrams: 200,
      purchasePrice: 400,
    });
    expect(created.status).toBe('ACTIVE');

    // 220g -> -100g = 120g (<= 150g eşik) => LOW
    const afterLow = await repo.adjustSpool(created.id, {
      mode: 'DELTA',
      deltaGrams: -100,
      note: 'Deneme düşümü',
    });
    expect(afterLow.spool.remainingGrams).toBe(120);
    expect(afterLow.spool.status).toBe('LOW');
    expect(afterLow.transaction.deltaGrams).toBe(-100);

    // Tartım senkronizasyonu: brüt 200g - dara 200g = 0g => EMPTY
    const afterWeigh = await repo.adjustSpool(created.id, {
      mode: 'WEIGH_IN',
      grossScaleGrams: 200,
    });
    expect(afterWeigh.spool.remainingGrams).toBe(0);
    expect(afterWeigh.spool.status).toBe('EMPTY');
    expect(afterWeigh.transaction.deltaGrams).toBe(-120);

    await repo.deleteSpool(created.id);
    const archived = await repo.getSpoolDetail(created.id);
    expect(archived.spool.status).toBe('ARCHIVED');
  });

  it('1 makara = en fazla 1 AMS slotu kuralını korur', async () => {
    const repo = createDemoRepository();
    // Başlangıçta spool-pla-charcoal slot-x1c-1-1 üzerinde takılı
    const printersAfter = await repo.assignAmsSlot('slot-a1m-1-2', 'spool-pla-charcoal');

    const slotsWithCharcoal: string[] = [];
    for (const printer of printersAfter) {
      for (const unit of printer.amsUnits) {
        for (const slot of unit.slots) {
          if (slot.spoolId === 'spool-pla-charcoal') {
            slotsWithCharcoal.push(slot.id);
          }
        }
      }
    }
    expect(slotsWithCharcoal).toEqual(['slot-a1m-1-2']);
  });

  it('kısmi başarısız baskı düşümü ve sıfıra kırpma sonrasında iade hayalet gramaj üretmez', async () => {
    const repo = createDemoRepository();
    const lowSpool = await repo.createSpool({
      brand: 'Sınır',
      name: 'Az Kalan Makara',
      material: 'PLA',
      colorHex: '#A855F7',
      initialWeightGrams: 1000,
      remainingGrams: 50,
      purchasePrice: 500,
    });

    // Planlanan 200g, FAILED %40 => 80g düşülmek istenir ama stok 50g -> 0g'a kırpılır (gerçek delta = -50)
    const job = await repo.createJob({
      title: 'Kısmi Başarısız Test',
      status: 'FAILED',
      quantity: 1,
      failureCompletionPct: 40,
      actualPrintTimeSeconds: 1800,
      realizedCogs: 40,
      filaments: [
        {
          spoolId: lowSpool.id,
          spoolNameSnapshot: lowSpool.name,
          plannedGrams: 200,
          unitCostPerGram: 0.5,
        },
      ],
    });

    expect(job.totalDeductedGrams).toBe(50);
    const depleted = await repo.getSpoolDetail(lowSpool.id);
    expect(depleted.spool.remainingGrams).toBe(0);
    expect(depleted.spool.status).toBe('EMPTY');

    // İade edildiğinde stok 80g değil tam 50g olmalı!
    const revertedJob = await repo.revertJob(job.id);
    expect(revertedJob.revertedAt).not.toBeNull();
    const restored = await repo.getSpoolDetail(lowSpool.id);
    expect(restored.spool.remainingGrams).toBe(50);
    expect(restored.spool.status).toBe('LOW');

    // Aynı baskı ikinci kez iade edilemez
    await expect(repo.revertJob(job.id)).rejects.toThrow(/geri alındı/i);
  });

  it('QR token ile makara bulur ve hızlı düşüm yapar; resetDemo başlangıç verisine döndürür', async () => {
    const repo = createDemoRepository();
    const spool = await repo.getSpoolByQr('LC-PLA-KOMUR-01');
    const before = spool.remainingGrams;

    const updated = await repo.qrQuickAction('LC-PLA-KOMUR-01', {
      action: 'DEDUCT',
      grams: 40,
      note: 'Telefondan hızlı düşüm',
    });
    expect(updated.spool.remainingGrams).toBe(before - 40);

    repo.resetDemo();
    const afterReset = await repo.getSpoolByQr('LC-PLA-KOMUR-01');
    expect(afterReset.remainingGrams).toBe(before);
  });

  it('demo seed projelerinin tamamı Zod güvenlik şemasından geçen gerçek PNG önizlemelere sahiptir', async () => {
    const repo = createDemoRepository();
    const projects = await repo.listProjects();
    expect(projects.length).toBeGreaterThanOrEqual(3);
    for (const proj of projects) {
      expect(proj.thumbnailDataUrl).toBeTruthy();
      expect(thumbnailDataUrlSchema.safeParse(proj.thumbnailDataUrl).success).toBe(true);
    }
  });
});
