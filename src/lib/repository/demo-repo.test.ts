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

  it('parça QR ile aktif baskıyı tamamlar, mamul stoğu artırır, geri alınca her ikisini de geri yükler', async () => {
    const repo = createDemoRepository();
    const beforeQr = await repo.getProjectByQr('LC-PART-ORG-01');
    expect(beforeQr.activeJobs).toHaveLength(1);
    const activeJob = beforeQr.activeJobs[0]!;
    expect(activeJob.status).toBe('PRINTING');

    const initialWarehouse = beforeQr.project.warehouseStockQty;
    const charcoalBefore = (await repo.getSpoolDetail('spool-pla-charcoal')).spool
      .remainingGrams;

    // Baskıyı QR üzerinden tamamla -> +2 adet mamul stok, -194g kömür filament
    const completed = await repo.transitionJob(activeJob.id, { nextStatus: 'COMPLETED' });
    expect(completed.status).toBe('COMPLETED');
    expect(completed.productStockAdded).toBe(2);

    const afterComplete = await repo.getProjectByQr('LC-PART-ORG-01');
    expect(afterComplete.project.warehouseStockQty).toBe(initialWarehouse + 2);
    expect(afterComplete.activeJobs).toHaveLength(0);
    expect((await repo.getSpoolDetail('spool-pla-charcoal')).spool.remainingGrams).toBe(
      charcoalBefore - 194,
    );

    // Geri al (revert) -> hem filament hem mamul stok eski haline döner
    await repo.revertJob(completed.id);
    const afterRevert = await repo.getProject('proj-organizer');
    expect(afterRevert.warehouseStockQty).toBe(initialWarehouse);
    expect((await repo.getSpoolDetail('spool-pla-charcoal')).spool.remainingGrams).toBe(
      charcoalBefore,
    );
  });

  it('satış noktasına konsinye teslimat, satış bildirimi, iade ve ödeme tahsilatı akışını yönetir', async () => {
    const repo = createDemoRepository();
    const partner = await repo.createPartner({
      name: 'Test Tasarım Dükkanı',
      type: 'CONSIGNMENT',
      defaultCommissionPct: 20,
    });

    const orgBefore = (await repo.getProject('proj-organizer')).warehouseStockQty;
    await repo.deliverToPartner(partner.id, {
      billingMode: 'CONSIGNMENT',
      items: [
        {
          projectId: 'proj-organizer',
          quantity: 4,
          shelfPrice: 750,
          commissionPct: 20,
          agreedUnitPrice: 600,
        },
      ],
    });

    expect((await repo.getProject('proj-organizer')).warehouseStockQty).toBe(orgBefore - 4);
    let detail = await repo.getPartnerDetail(partner.id);
    expect(detail.partner.summary.currentStockQty).toBe(4);
    expect(detail.partner.summary.pendingReceivable).toBe(0);

    // 2 adet satıldı -> 1200 TL alacak
    detail = await repo.recordPartnerSale(partner.id, {
      projectId: 'proj-organizer',
      quantity: 2,
      agreedUnitPrice: 600,
    });
    expect(detail.partner.summary.currentStockQty).toBe(2);
    expect(detail.partner.summary.pendingReceivable).toBe(1200);

    // 1 adet iade -> atölye +1, bayi 1
    detail = await repo.returnFromPartner(partner.id, {
      projectId: 'proj-organizer',
      quantity: 1,
    });
    expect(detail.partner.summary.currentStockQty).toBe(1);
    expect((await repo.getProject('proj-organizer')).warehouseStockQty).toBe(orgBefore - 3);

    // 700 TL tahsilat -> kalan 500 TL
    detail = await repo.recordPartnerPayment(partner.id, {
      amount: 700,
      method: 'CASH',
    });
    expect(detail.partner.summary.totalCollected).toBe(700);
    expect(detail.partner.summary.pendingReceivable).toBe(500);
  });

  it('demo JSON yedekleme/geri yükleme tüm durumu korur ve bozuk JSON reddedilir', async () => {
    const repo = createDemoRepository();
    const customSpool = await repo.createSpool({
      brand: 'YedekMarka',
      name: 'Yedek Test Makara',
      material: 'PETG',
      colorHex: '#10B981',
      initialWeightGrams: 1000,
      remainingGrams: 777,
      purchasePrice: 650,
    });

    const exported = repo.exportDemoJson();
    repo.resetDemo();
    const afterReset = await repo.listSpools();
    expect(afterReset.some((s) => s.id === customSpool.id)).toBe(false);

    // Bozuk JSON ve eksik şema mevcut durumu bozmamalı
    expect(() => repo.importDemoJson('{bozuk json')).toThrow(/Geçersiz JSON/i);
    expect(() =>
      repo.importDemoJson(JSON.stringify({ settings: { currency: 'TRY' } })),
    ).toThrow(/eksik|uyumlu değil/i);

    repo.importDemoJson(exported);
    const restored = await repo.listSpools();
    const found = restored.find((s) => s.id === customSpool.id);
    expect(found?.remainingGrams).toBe(777);

    const finance = await repo.getFinanceData();
    expect(finance.spools.some((s) => s.id === customSpool.id)).toBe(true);
    expect(finance.partners.length).toBeGreaterThan(0);
  });
});
