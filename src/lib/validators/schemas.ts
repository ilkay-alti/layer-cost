import { z } from 'zod';
import {
  CURRENCY_CODES,
  DELIVERY_STATUSES,
  FILAMENT_MATERIALS,
  PARTNER_TYPES,
  PAYMENT_METHODS,
  PRINT_JOB_STATUSES,
  PRODUCT_STOCK_TX_TYPES,
  SLICER_FILE_TYPES,
  SPOOL_STATUSES,
  SUPPLY_CATEGORIES,
} from '@/lib/constants';
import { MAX_PROJECT_TAGS, MAX_TAG_LENGTH, normalizeTags } from '@/lib/catalog/tags';

export {
  CURRENCY_CODES,
  DELIVERY_STATUSES,
  FILAMENT_MATERIALS,
  PARTNER_TYPES,
  PAYMENT_METHODS,
  PRINT_JOB_STATUSES,
  PRODUCT_STOCK_TX_TYPES,
  SLICER_FILE_TYPES,
  SPOOL_STATUSES,
  SUPPLY_CATEGORIES,
};

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Renk kodu #RRGGBB formatında olmalıdır (ör. #F97316).')
  .transform((v) => v.toUpperCase());

export const thumbnailDataUrlSchema = z
  .string()
  .max(45_000, 'Önizleme görseli 45 KB boyut sınırını aşıyor.')
  .regex(
    /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/,
    'Önizleme görseli yalnızca base64 WebP, PNG veya JPEG olabilir.',
  );

export const strongPasswordSchema = z
  .string()
  .min(8, 'Şifre en az 8 karakter olmalıdır.')
  .max(128, 'Şifre en fazla 128 karakter olabilir.')
  .refine(
    (v) => /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v) && /\d/.test(v),
    'Şifre en az bir harf ve bir rakam içermelidir.',
  );

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Ad en az 2 karakter olmalıdır.').max(80),
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.').max(254),
  password: strongPasswordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Geçersiz doğrulama bağlantısı.').max(256),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.').max(254),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.').max(254),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Geçersiz sıfırlama bağlantısı.').max(256),
  password: strongPasswordSchema,
});

export const httpUrlSchema = z
  .string()
  .trim()
  .max(500, 'URL en fazla 500 karakter olabilir.')
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Yalnızca http:// veya https:// ile başlayan geçerli bir URL girin.');

export const loginSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.').max(254),
  password: z
    .string()
    .min(1, 'Şifre gereklidir.')
    .max(128, 'Şifre en fazla 128 karakter olabilir.'),
});

export const updateSettingsSchema = z.object({
  currency: z.enum(CURRENCY_CODES).optional(),
  electricityRatePerKwh: z
    .number()
    .min(0, 'Elektrik birim fiyatı negatif olamaz.')
    .max(1000)
    .optional(),
  hourlyLaborRate: z.number().min(0, 'İşçilik ücreti negatif olamaz.').max(50_000).optional(),
  defaultFailureRatePct: z
    .number()
    .min(0, 'Hata payı %0 altında olamaz.')
    .max(50, 'Hata payı en fazla %50 olabilir.')
    .optional(),
  defaultProfitMarginPct: z
    .number()
    .min(0, 'Kâr marjı %0 altında olamaz.')
    .max(95, 'Kâr marjı %95 altında olmalıdır.')
    .optional(),
  defaultMarketplaceFeePct: z
    .number()
    .min(0, 'Pazaryeri komisyonu %0 altında olamaz.')
    .max(60, 'Pazaryeri komisyonu en fazla %60 olabilir.')
    .optional(),
  defaultVatPct: z
    .number()
    .min(0, 'KDV oranı %0 altında olamaz.')
    .max(50, 'KDV oranı en fazla %50 olabilir.')
    .optional(),
  marketplaceFeeOnGross: z.boolean().optional(),
  lowStockThresholdGrams: z
    .number()
    .int('Kritik stok eşiği tam sayı olmalıdır.')
    .min(10, 'Kritik stok eşiği en az 10 g olmalıdır.')
    .max(2000)
    .optional(),
  catalogEnabled: z.boolean().optional(),
  catalogSlug: z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .min(3, 'Katalog adresi en az 3 karakter olmalıdır.')
        .max(60, 'Katalog adresi en fazla 60 karakter olabilir.')
        .regex(
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
          'Katalog adresi yalnızca küçük harf, rakam ve tire (-) içerebilir.',
        ),
    ])
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v)),
  catalogTitle: z.string().trim().max(100).nullable().optional(),
  catalogSubtitle: z.string().trim().max(400).nullable().optional(),
  catalogWhatsapp: z.string().trim().max(30).nullable().optional(),
  catalogShowPrices: z.boolean().optional(),
  catalogShowStockBadge: z.boolean().optional(),
});

export const createProjectGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Grup adı en az 2 karakter olmalıdır.')
    .max(60, 'Grup adı en fazla 60 karakter olabilir.'),
  description: z.string().trim().max(300).nullable().optional(),
  colorHex: hexColorSchema.default('#F59E0B'),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});

export const updateProjectGroupSchema = createProjectGroupSchema.partial();

export const projectTagsSchema = z
  .array(z.string().trim().min(1).max(MAX_TAG_LENGTH))
  .max(MAX_PROJECT_TAGS, `En fazla ${MAX_PROJECT_TAGS} etiket eklenebilir.`)
  .transform((tags) => normalizeTags(tags));

export const createPrinterSchema = z.object({
  name: z.string().trim().min(2, 'Yazıcı adı en az 2 karakter olmalıdır.').max(80),
  brand: z.string().trim().min(1).max(60).default('Bambu Lab'),
  modelId: z.string().trim().max(40).nullable().optional(),
  nozzleDiameterMm: z.number().min(0.1).max(2.0).default(0.4),
  powerWatts: z.number().int().min(10).max(5000).default(120),
  purchasePrice: z.number().min(0).max(10_000_000).default(55000),
  lifespanHours: z.number().int().min(100).max(50_000).default(3000),
  maintenancePerHour: z.number().min(0).max(10_000).default(5),
  amsUnitCount: z.number().int().min(0).max(4).default(1),
  isDefault: z.boolean().optional(),
});

export const updatePrinterSchema = createPrinterSchema.partial();

export const createSpoolSchema = z
  .object({
    brand: z.string().trim().min(1, 'Marka gereklidir.').max(60),
    name: z.string().trim().min(1, 'Makara adı gereklidir.').max(100),
    material: z.enum(FILAMENT_MATERIALS).default('PLA'),
    subtype: z.string().trim().max(40).nullable().optional(),
    colorHex: hexColorSchema,
    colorName: z.string().trim().max(40).nullable().optional(),
    diameterMm: z.number().min(1.0).max(3.5).default(1.75),
    initialWeightGrams: z
      .number()
      .int('Başlangıç ağırlığı tam sayı olmalıdır.')
      .min(1, 'Başlangıç ağırlığı 0’dan büyük olmalıdır.')
      .max(25_000),
    remainingGrams: z
      .number()
      .int('Kalan ağırlık tam sayı olmalıdır.')
      .min(0, 'Kalan ağırlık negatif olamaz.')
      .max(25_000),
    tareWeightGrams: z.number().int().min(0).max(5000).nullable().optional(),
    purchasePrice: z.number().min(0, 'Alış fiyatı negatif olamaz.').max(1_000_000),
    lowStockThresholdGrams: z.number().int().min(10).max(5000).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((data) => data.remainingGrams <= data.initialWeightGrams, {
    message: 'Kalan ağırlık başlangıç ağırlığından büyük olamaz.',
    path: ['remainingGrams'],
  });

export const updateSpoolSchema = z.object({
  brand: z.string().trim().min(1).max(60).optional(),
  name: z.string().trim().min(1).max(100).optional(),
  material: z.enum(FILAMENT_MATERIALS).optional(),
  subtype: z.string().trim().max(40).nullable().optional(),
  colorHex: hexColorSchema.optional(),
  colorName: z.string().trim().max(40).nullable().optional(),
  diameterMm: z.number().min(1.0).max(3.5).optional(),
  tareWeightGrams: z.number().int().min(0).max(5000).nullable().optional(),
  purchasePrice: z.number().min(0).max(1_000_000).optional(),
  lowStockThresholdGrams: z.number().int().min(10).max(5000).nullable().optional(),
  status: z.enum(SPOOL_STATUSES).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const adjustSpoolStockSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('DELTA'),
    deltaGrams: z
      .number()
      .int('Miktar tam sayı olmalıdır.')
      .refine((v) => v !== 0, 'Değişim miktarı 0 olamaz.'),
    type: z.enum(['QR_QUICK_DEDUCT', 'MANUAL_ADJUSTMENT']).default('MANUAL_ADJUSTMENT'),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    mode: z.literal('WEIGH_IN'),
    grossScaleGrams: z
      .number()
      .int('Tartım değeri tam sayı olmalıdır.')
      .min(0, 'Tartım değeri negatif olamaz.')
      .max(30_000),
    tareWeightGrams: z.number().int().min(0).max(5000).optional(),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    mode: z.literal('MARK_EMPTY'),
    note: z.string().trim().max(300).optional(),
  }),
]);

export const assignAmsSlotSchema = z.object({
  spoolId: z.string().min(1).nullable(),
});

export const createSupplyItemSchema = z.object({
  name: z.string().trim().min(1, 'Kalem adı gereklidir.').max(100),
  category: z.enum(SUPPLY_CATEGORIES).default('HARDWARE'),
  unitCost: z.number().min(0, 'Birim maliyet negatif olamaz.').max(1_000_000),
  unitLabel: z.string().trim().min(1).max(30).default('adet'),
  supplierUrl: httpUrlSchema.nullable().optional().or(z.literal('')),
});

export const updateSupplyItemSchema = createSupplyItemSchema.partial();

export const projectFilamentSchema = z.object({
  spoolId: z.string().min(1).nullable().optional(),
  slotIndex: z.number().int().min(1).max(16),
  material: z.enum(FILAMENT_MATERIALS).default('PLA'),
  colorHex: hexColorSchema,
  modelGrams: z.number().min(0).max(50_000),
  flushGrams: z.number().min(0).max(20_000).default(0),
  fallbackPricePerKg: z.number().min(0).max(100_000).default(650),
});

export const projectBomItemSchema = z.object({
  supplyItemId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(1, 'BOM kalem adı gereklidir.').max(100),
  category: z.enum(SUPPLY_CATEGORIES).default('HARDWARE'),
  quantity: z.number().min(0.01, 'Adet 0’dan büyük olmalıdır.').max(10_000),
  unitCost: z.number().min(0, 'Birim maliyet negatif olamaz.').max(1_000_000),
});

export const createProjectSchema = z.object({
  printerId: z.string().min(1).nullable().optional(),
  groupId: z.string().min(1).nullable().optional(),
  sku: z.string().trim().max(40).nullable().optional(),
  warehouseStockQty: z.number().int().min(0).max(100_000).optional(),
  minStockQty: z.number().int().min(0).max(10_000).optional(),
  name: z.string().trim().min(2, 'Proje adı en az 2 karakter olmalıdır.').max(120),
  description: z.string().trim().max(1500).nullable().optional(),
  tags: projectTagsSchema.default([]),
  isCatalogVisible: z.boolean().default(true),
  catalogPrice: z
    .number()
    .min(0, 'Katalog fiyatı negatif olamaz.')
    .max(10_000_000)
    .nullable()
    .optional(),
  catalogDescription: z.string().trim().max(1500).nullable().optional(),
  sourceFileName: z.string().trim().max(200).nullable().optional(),
  sourceFileType: z.enum(SLICER_FILE_TYPES).default('THREE_MF'),
  selectedPlateIndex: z.number().int().min(1).max(100).default(1),
  plateCount: z.number().int().min(1).max(100).default(1),
  plateName: z.string().trim().max(120).nullable().optional(),
  slicerPrinterModelId: z.string().trim().max(50).nullable().optional(),
  nozzleDiameterMm: z.number().min(0.1).max(2.0).nullable().optional(),
  thumbnailDataUrl: thumbnailDataUrlSchema.nullable().optional(),
  printTimeSeconds: z.number().int().min(0).max(10_000_000),
  totalWeightGrams: z.number().min(0).max(100_000),
  flushWeightGrams: z.number().min(0).max(50_000).default(0),
  failureRatePct: z.number().min(0).max(50),
  laborMinutes: z.number().int().min(0).max(10_000).default(0),
  hourlyLaborRate: z.number().min(0).max(50_000),
  electricityRatePerKwh: z.number().min(0).max(1000),
  targetProfitMarginPct: z.number().min(0).max(95),
  marketplaceFeePct: z.number().min(0).max(60).default(0),
  vatPct: z.number().min(0).max(50).default(0),
  marketplaceFeeOnGross: z.boolean().default(true),
  calculatedCogs: z.number().min(0).max(100_000_000),
  suggestedRetailPrice: z.number().min(0).max(100_000_000),
  estimatedNetProfit: z.number().min(-100_000_000).max(100_000_000),
  filaments: z.array(projectFilamentSchema).max(32).default([]),
  bomItems: z.array(projectBomItemSchema).max(100).default([]),
});

export const updateProjectSchema = createProjectSchema.partial();

export const printJobFilamentUsageInputSchema = z.object({
  spoolId: z.string().min(1).nullable().optional(),
  spoolNameSnapshot: z.string().trim().min(1).max(120),
  plannedGrams: z.number().min(0).max(100_000),
  unitCostPerGram: z.number().min(0).max(1000),
});

export const createPrintJobSchema = z
  .object({
    projectId: z.string().min(1).nullable().optional(),
    printerId: z.string().min(1).nullable().optional(),
    title: z.string().trim().min(2, 'Baskı başlığı en az 2 karakter olmalıdır.').max(140),
    status: z.enum(PRINT_JOB_STATUSES).default('COMPLETED'),
    quantity: z.number().int().min(1).max(1000).default(1),
    failureCompletionPct: z
      .number()
      .int('Tamamlanma oranı tam sayı olmalıdır.')
      .min(1, 'Tamamlanma oranı en az %1 olmalıdır.')
      .max(100, 'Tamamlanma oranı en fazla %100 olabilir.')
      .nullable()
      .optional(),
    actualPrintTimeSeconds: z.number().int().min(0).max(10_000_000),
    realizedCogs: z.number().min(0).max(100_000_000),
    salePrice: z.number().min(0).max(100_000_000).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    filaments: z.array(printJobFilamentUsageInputSchema).max(32).default([]),
  })
  .superRefine((data, ctx) => {
    if (
      data.status === 'FAILED' &&
      (data.failureCompletionPct === null || data.failureCompletionPct === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Başarısız baskılarda tamamlanma oranı (%1–100) belirtilmelidir.',
        path: ['failureCompletionPct'],
      });
    }
  });

export const qrQuickActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('DEDUCT'),
    grams: z
      .number()
      .int('Miktar tam sayı olmalıdır.')
      .min(1, 'Düşüm miktarı en az 1 g olmalıdır.')
      .max(10_000),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('WEIGH_IN'),
    grossScaleGrams: z.number().int().min(0).max(30_000),
    tareWeightGrams: z.number().int().min(0).max(5000).optional(),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('MARK_EMPTY'),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal('ASSIGN_AMS'),
    slotId: z.string().min(1, 'AMS slotu seçilmelidir.'),
  }),
]);

export const transitionPrintJobSchema = z
  .object({
    nextStatus: z.enum(['PRINTING', 'COMPLETED', 'FAILED', 'CANCELLED']),
    failureCompletionPct: z
      .number()
      .int('Tamamlanma oranı tam sayı olmalıdır.')
      .min(1, 'Tamamlanma oranı en az %1 olmalıdır.')
      .max(100, 'Tamamlanma oranı en fazla %100 olabilir.')
      .nullable()
      .optional(),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.nextStatus === 'FAILED' &&
      (data.failureCompletionPct === null || data.failureCompletionPct === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Başarısız baskıda tamamlanma oranı (%1–100) zorunludur.',
        path: ['failureCompletionPct'],
      });
    }
  });

export const adjustProductStockSchema = z.object({
  type: z.enum(['MANUAL_ADJUSTMENT', 'DIRECT_SALE']).default('MANUAL_ADJUSTMENT'),
  deltaQty: z
    .number()
    .int('Adet tam sayı olmalıdır.')
    .refine((v) => v !== 0, 'Değişim miktarı 0 olamaz.'),
  unitPrice: z.number().min(0).max(10_000_000).nullable().optional(),
  note: z.string().trim().max(300).optional(),
});

export const createPartnerSchema = z.object({
  name: z.string().trim().min(2, 'Satış noktası adı en az 2 karakter olmalıdır.').max(120),
  type: z.enum(PARTNER_TYPES).default('CONSIGNMENT'),
  contactName: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  defaultCommissionPct: z
    .number()
    .min(0, 'Komisyon %0 altında olamaz.')
    .max(90, 'Komisyon en fazla %90 olabilir.')
    .default(0),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const updatePartnerSchema = createPartnerSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const partnerDeliveryItemSchema = z.object({
  projectId: z.string().min(1, 'Parça seçilmelidir.'),
  quantity: z
    .number()
    .int('Adet tam sayı olmalıdır.')
    .min(1, 'Adet en az 1 olmalıdır.')
    .max(10_000),
  shelfPrice: z.number().min(0).max(10_000_000).nullable().optional(),
  commissionPct: z.number().min(0).max(90).default(0),
  agreedUnitPrice: z.number().min(0, 'Anlaşmalı birim fiyat negatif olamaz.').max(10_000_000),
});

export const createPartnerDeliverySchema = z.object({
  deliveryDate: z.string().datetime().optional(),
  status: z.enum(['PREPARING', 'IN_TRANSIT', 'DELIVERED']).default('PREPARING'),
  trackingCode: z.string().trim().max(80).nullable().optional(),
  recipientName: z.string().trim().max(80).nullable().optional(),
  billingMode: z.enum(PARTNER_TYPES).optional(),
  items: z.array(partnerDeliveryItemSchema).min(1, 'En az 1 parça eklemelisiniz.').max(50),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const transitionDeliverySchema = z.object({
  nextStatus: z.enum(['IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  trackingCode: z.string().trim().max(80).nullable().optional(),
  recipientName: z.string().trim().max(80).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

export const recordPartnerSaleSchema = z.object({
  projectId: z.string().min(1, 'Parça seçilmelidir.'),
  quantity: z
    .number()
    .int('Satış adedi tam sayı olmalıdır.')
    .min(1, 'Adet en az 1 olmalıdır.')
    .max(10_000),
  agreedUnitPrice: z.number().min(0, 'Birim fiyat negatif olamaz.').max(10_000_000),
  soldAt: z.string().datetime().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export const returnPartnerStockSchema = z.object({
  projectId: z.string().min(1, 'Parça seçilmelidir.'),
  quantity: z
    .number()
    .int('İade adedi tam sayı olmalıdır.')
    .min(1, 'Adet en az 1 olmalıdır.')
    .max(10_000),
  note: z.string().trim().max(500).nullable().optional(),
});

export const recordPartnerPaymentSchema = z.object({
  amount: z.number().positive('Ödeme tutarı 0’dan büyük olmalıdır.').max(100_000_000),
  method: z.enum(PAYMENT_METHODS).default('BANK_TRANSFER'),
  paidAt: z.string().datetime().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});
