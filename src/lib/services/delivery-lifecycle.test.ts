import { describe, expect, it } from 'vitest';
import { createInMemoryRepository } from '@/test/in-memory-repo';

describe('Teslimat (Delivery) yaşam döngüsü: Hazırlanıyor -> Yolda -> Teslim Edildi / İptal', () => {
  it('Hazırlanıyor durumunda atölye stoğunu rezerve eder, Teslim Edildi anında bayi stoğuna geçirir', async () => {
    window.localStorage.clear();
    const repo = createInMemoryRepository();

    const warehouseBefore = (await repo.getProject('proj-organizer')).warehouseStockQty;
    const partnerBefore = (await repo.getPartnerDetail('partner-kadikoy')).partner.summary
      .currentStockQty;

    // 2 adet PREPARING teslimat oluştur
    await repo.deliverToPartner('partner-kadikoy', {
      status: 'PREPARING',
      billingMode: 'CONSIGNMENT',
      items: [
        {
          projectId: 'proj-organizer',
          quantity: 2,
          shelfPrice: 800,
          commissionPct: 20,
          agreedUnitPrice: 640,
        },
      ],
      notes: 'Paketleme aşamasında',
    });

    // Atölye stoğu hemen rezerve edilip düşülür, ama bayi stoğuna HENÜZ geçmez!
    expect((await repo.getProject('proj-organizer')).warehouseStockQty).toBe(
      warehouseBefore - 2,
    );
    expect(
      (await repo.getPartnerDetail('partner-kadikoy')).partner.summary.currentStockQty,
    ).toBe(partnerBefore);

    const deliveries = await repo.listDeliveries();
    const preparing = deliveries.find((d) => d.status === 'PREPARING')!;
    expect(preparing).toBeDefined();

    // PREPARING -> IN_TRANSIT (kargo takip no ile)
    const inTransit = await repo.transitionDelivery(preparing.id, {
      nextStatus: 'IN_TRANSIT',
      trackingCode: 'YK-998877',
    });
    expect(inTransit.status).toBe('IN_TRANSIT');
    expect(inTransit.trackingCode).toBe('YK-998877');
    expect(inTransit.dispatchedAt).toBeTruthy();
    expect(
      (await repo.getPartnerDetail('partner-kadikoy')).partner.summary.currentStockQty,
    ).toBe(partnerBefore);

    // IN_TRANSIT -> DELIVERED (artık bayi stoğuna işlenir!)
    const delivered = await repo.transitionDelivery(preparing.id, {
      nextStatus: 'DELIVERED',
      recipientName: 'Mert Kaya',
    });
    expect(delivered.status).toBe('DELIVERED');
    expect(delivered.recipientName).toBe('Mert Kaya');
    expect(delivered.deliveredAt).toBeTruthy();
    expect(
      (await repo.getPartnerDetail('partner-kadikoy')).partner.summary.currentStockQty,
    ).toBe(partnerBefore + 2);

    // Teslim edilmiş sevkiyat tekrar iptal/değiştirilemez
    await expect(
      repo.transitionDelivery(preparing.id, { nextStatus: 'CANCELLED' }),
    ).rejects.toThrow(/sonlandı/i);
  });

  it('Hazırlanıyor veya Yolda durumundaki teslimat iptal edilirse rezerve mamul stok atölyeye geri döner', async () => {
    window.localStorage.clear();
    const repo = createInMemoryRepository();

    const warehouseBefore = (await repo.getProject('proj-headphone')).warehouseStockQty;
    await repo.deliverToPartner('partner-besiktas', {
      status: 'IN_TRANSIT',
      trackingCode: 'KURYE-01',
      billingMode: 'CONSIGNMENT',
      items: [
        {
          projectId: 'proj-headphone',
          quantity: 3,
          shelfPrice: 580,
          commissionPct: 25,
          agreedUnitPrice: 435,
        },
      ],
    });
    expect((await repo.getProject('proj-headphone')).warehouseStockQty).toBe(
      warehouseBefore - 3,
    );

    const list = await repo.listDeliveries();
    const target = list.find((d) => d.trackingCode === 'KURYE-01')!;

    const cancelled = await repo.transitionDelivery(target.id, { nextStatus: 'CANCELLED' });
    expect(cancelled.status).toBe('CANCELLED');
    expect((await repo.getProject('proj-headphone')).warehouseStockQty).toBe(warehouseBefore);
  });
});
