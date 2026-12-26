import { describe, expect, it } from 'vitest';
import { resolveQrTarget } from './resolve-qr';

describe('QR Kod Çözümleyici (resolveQrTarget — Sınır & Güvenlik Durumları)', () => {
  it('küçük harfli ham kodları büyük harfe normalize eder ve boşlukları temizler', () => {
    expect(resolveQrTarget('  lc-part-org-01  ')).toEqual({
      kind: 'part',
      token: 'LC-PART-ORG-01',
      href: '/p/LC-PART-ORG-01',
    });
    expect(resolveQrTarget('  lc-pla-komur-01 ')).toEqual({
      kind: 'spool',
      token: 'LC-PLA-KOMUR-01',
      href: '/s/LC-PLA-KOMUR-01',
    });
  });

  it('tam URL, hash ve sorgu parametreli bağlantılardan tokenı güvenle ayıklar', () => {
    expect(resolveQrTarget('http://localhost:3000/p/LC-PART-TEST_99#ust')).toEqual({
      kind: 'part',
      token: 'LC-PART-TEST_99',
      href: '/p/LC-PART-TEST_99',
    });
    expect(resolveQrTarget('https://app.layercost.io/s/cuid12345?from=cam')).toEqual({
      kind: 'spool',
      token: 'cuid12345',
      href: '/s/cuid12345',
    });
  });

  it('boş metin, XSS şeması, yol geçişi (path traversal) ve geçersiz kodları reddeder', () => {
    expect(resolveQrTarget('')).toBeNull();
    expect(resolveQrTarget('   ')).toBeNull();
    expect(resolveQrTarget('javascript:alert(1)')).toBeNull();
    expect(resolveQrTarget('/p/../../etc/passwd')).toBeNull();
    expect(resolveQrTarget('LC-1')).toBeNull(); // çok kısa
    expect(resolveQrTarget('https://example.com/other/ABC123')).toBeNull();
  });
});
