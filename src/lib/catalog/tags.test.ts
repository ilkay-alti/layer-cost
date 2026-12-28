import { describe, expect, it } from 'vitest';
import {
  buildWhatsappInquiryUrl,
  collectAllTags,
  MAX_PROJECT_TAGS,
  normalizeTags,
  slugifyTurkish,
} from './tags';

describe('catalog/tags', () => {
  it('Türkçe karakterleri güvenli URL slug formatına dönüştürür', () => {
    expect(slugifyTurkish('Kahve Seti')).toBe('kahve-seti');
    expect(slugifyTurkish('Işık & Şık Masaüstü Ürünleri!')).toBe('isik-sik-masaustu-urunleri');
    expect(slugifyTurkish('  Çay_Özel---ĞÜ  ')).toBe('cay-ozel-gu');
    expect(slugifyTurkish('!!!')).toBe('');
  });

  it('etiketleri normalleştirir, tekilleştirir ve 15 ile sınırlar', () => {
    expect(normalizeTags(['  #Kahve  ', 'KAHVE', 'Hediyelik  Set', '', '  # '])).toEqual([
      'kahve',
      'hediyelik set',
    ]);

    const many = Array.from({ length: 25 }, (_, i) => `Etiket ${i + 1}`);
    expect(normalizeTags(many)).toHaveLength(MAX_PROJECT_TAGS);
  });

  it('tüm projelerden frekansa göre sıralı etiket özeti çıkarır', () => {
    const collected = collectAllTags([
      { tags: ['kahve', 'mutfak'] },
      { tags: ['Kahve', 'hediyelik'] },
      { tags: ['kahve', 'mutfak'] },
    ]);
    expect(collected).toEqual([
      { tag: 'kahve', count: 3 },
      { tag: 'mutfak', count: 2 },
      { tag: 'hediyelik', count: 1 },
    ]);
  });

  it('WhatsApp sipariş linkini TR numara normalizasyonuyla üretir', () => {
    const url = buildWhatsappInquiryUrl('0532 412 11 22', 'Espresso Tamper', '₺350,00');
    expect(url).toContain('https://wa.me/905324121122?text=');
    expect(decodeURIComponent(url!)).toContain('Espresso Tamper');
    expect(decodeURIComponent(url!)).toContain('₺350,00');

    expect(buildWhatsappInquiryUrl('123', 'Test')).toBeNull();
    expect(buildWhatsappInquiryUrl('', 'Test')).toBeNull();
  });
});
