import { describe, expect, it } from 'vitest';
import {
  adjustProductStockSchema,
  createPartnerDeliverySchema,
  createPartnerSchema,
  createPrintJobSchema,
  createSpoolSchema,
  recordPartnerPaymentSchema,
  recordPartnerSaleSchema,
  returnPartnerStockSchema,
  thumbnailDataUrlSchema,
  transitionPrintJobSchema,
  updateSettingsSchema,
} from './schemas';

describe('Zod doğrulama şemaları', () => {
  describe('thumbnailDataUrlSchema (XSS ve boyut koruması)', () => {
    it('geçerli webp, png ve jpeg data URI değerlerini kabul eder', () => {
      expect(
        thumbnailDataUrlSchema.safeParse('data:image/webp;base64,UklGRh4AAABXRUJQ').success,
      ).toBe(true);
      expect(
        thumbnailDataUrlSchema.safeParse('data:image/png;base64,iVBORw0KGgo=').success,
      ).toBe(true);
      expect(
        thumbnailDataUrlSchema.safeParse('data:image/jpeg;base64,/9j/4AAQSkZJ').success,
      ).toBe(true);
    });

    it('SVG XSS payload ve harici HTTP URL değerlerini reddeder', () => {
      const svgPayload = `data:image/svg+xml;base64,${Buffer.from('<svg onload=alert(1)/>').toString('base64')}`;
      expect(thumbnailDataUrlSchema.safeParse(svgPayload).success).toBe(false);
      expect(thumbnailDataUrlSchema.safeParse('https://evil.example/img.png').success).toBe(
        false,
      );
      expect(thumbnailDataUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    });

    it('45.000 karakteri aşan büyük data URI değerlerini reddeder', () => {
      const oversized = `data:image/webp;base64,${'A'.repeat(45_000)}`;
      expect(thumbnailDataUrlSchema.safeParse(oversized).success).toBe(false);
    });
  });

  describe('createSpoolSchema', () => {
    const validSpool = {
      brand: 'Porima',
      name: 'Turuncu PLA',
      material: 'PLA',
      colorHex: '#F97316',
      initialWeightGrams: 1000,
      remainingGrams: 750,
      purchasePrice: 550,
    };

    it('geçerli makara verisini kabul eder', () => {
      const result = createSpoolSchema.safeParse(validSpool);
      expect(result.success).toBe(true);
    });

    it('geçersiz HEX renk kodlarını reddeder', () => {
      expect(createSpoolSchema.safeParse({ ...validSpool, colorHex: '#GGG' }).success).toBe(
        false,
      );
      expect(createSpoolSchema.safeParse({ ...validSpool, colorHex: 'red' }).success).toBe(
        false,
      );
      expect(createSpoolSchema.safeParse({ ...validSpool, colorHex: '#12345' }).success).toBe(
        false,
      );
    });

    it('negatif ağırlık, negatif fiyat veya başlangıcı aşan kalan gramajı reddeder', () => {
      expect(
        createSpoolSchema.safeParse({ ...validSpool, initialWeightGrams: -100 }).success,
      ).toBe(false);
      expect(createSpoolSchema.safeParse({ ...validSpool, purchasePrice: -10 }).success).toBe(
        false,
      );
      expect(createSpoolSchema.safeParse({ ...validSpool, remainingGrams: 1200 }).success).toBe(
        false,
      );
    });
  });

  describe('createPrintJobSchema', () => {
    it('FAILED durumunda 1-100 dışı tamamlanma yüzdesini reddeder', () => {
      const base = {
        title: 'Vazo Testi',
        status: 'FAILED',
        quantity: 1,
        actualPrintTimeSeconds: 3600,
        realizedCogs: 120,
        filaments: [],
      };
      expect(createPrintJobSchema.safeParse({ ...base, failureCompletionPct: 0 }).success).toBe(
        false,
      );
      expect(
        createPrintJobSchema.safeParse({ ...base, failureCompletionPct: 101 }).success,
      ).toBe(false);
      expect(
        createPrintJobSchema.safeParse({ ...base, failureCompletionPct: 45 }).success,
      ).toBe(true);
    });

    it('FAILED durumunda failureCompletionPct eksikse reddeder', () => {
      const result = createPrintJobSchema.safeParse({
        title: 'Başarısız Baskı',
        status: 'FAILED',
        quantity: 1,
        actualPrintTimeSeconds: 1800,
        realizedCogs: 50,
        filaments: [],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('updateSettingsSchema', () => {
    it('0-50 aralığı dışındaki hata payı oranlarını reddeder', () => {
      expect(updateSettingsSchema.safeParse({ defaultFailureRatePct: -5 }).success).toBe(false);
      expect(updateSettingsSchema.safeParse({ defaultFailureRatePct: 55 }).success).toBe(false);
      expect(updateSettingsSchema.safeParse({ defaultFailureRatePct: 10 }).success).toBe(true);
    });
  });

  describe('Parça QR geçiş, mamul stok ve bayi şemaları', () => {
    it('FAILED geçişinde 1-100 arası failureCompletionPct zorunlu tutar', () => {
      expect(transitionPrintJobSchema.safeParse({ nextStatus: 'FAILED' }).success).toBe(false);
      expect(
        transitionPrintJobSchema.safeParse({ nextStatus: 'FAILED', failureCompletionPct: 0 })
          .success,
      ).toBe(false);
      expect(
        transitionPrintJobSchema.safeParse({ nextStatus: 'FAILED', failureCompletionPct: 65 })
          .success,
      ).toBe(true);
      expect(transitionPrintJobSchema.safeParse({ nextStatus: 'COMPLETED' }).success).toBe(
        true,
      );
    });

    it('mamul stok düzenlemede 0 değişim miktarını reddeder', () => {
      expect(
        adjustProductStockSchema.safeParse({ type: 'MANUAL_ADJUSTMENT', deltaQty: 0 }).success,
      ).toBe(false);
      expect(
        adjustProductStockSchema.safeParse({
          type: 'DIRECT_SALE',
          deltaQty: -2,
          unitPrice: 500,
        }).success,
      ).toBe(true);
    });

    it('bayi, teslimat, satış bildirimi, iade ve ödeme şemalarını doğrular', () => {
      expect(
        createPartnerSchema.safeParse({
          name: 'Kadıköy Hobi Kafe',
          type: 'CONSIGNMENT',
          defaultCommissionPct: 20,
        }).success,
      ).toBe(true);
      expect(
        createPartnerSchema.safeParse({
          name: 'Hatalı Komisyon',
          defaultCommissionPct: 110,
        }).success,
      ).toBe(false);
      expect(createPartnerDeliverySchema.safeParse({ items: [] }).success).toBe(false);
      expect(
        createPartnerDeliverySchema.safeParse({
          billingMode: 'CONSIGNMENT',
          items: [{ projectId: 'proj-1', quantity: 5, agreedUnitPrice: 520 }],
        }).success,
      ).toBe(true);
      expect(
        recordPartnerSaleSchema.safeParse({
          projectId: 'proj-1',
          quantity: 0,
          agreedUnitPrice: 520,
        }).success,
      ).toBe(false);
      expect(
        returnPartnerStockSchema.safeParse({ projectId: 'proj-1', quantity: 2 }).success,
      ).toBe(true);
      expect(
        recordPartnerPaymentSchema.safeParse({ amount: -100, method: 'CASH' }).success,
      ).toBe(false);
      expect(
        recordPartnerPaymentSchema.safeParse({ amount: 1500, method: 'BANK_TRANSFER' }).success,
      ).toBe(true);
    });
  });
});
