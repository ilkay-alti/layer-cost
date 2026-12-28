const TR_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  I: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

export const MAX_PROJECT_TAGS = 15;
export const MAX_TAG_LENGTH = 32;
export const MAX_SLUG_LENGTH = 60;

/**
 * Türkçe karakterleri ASCII eşdeğerlerine çevirerek URL-güvenli slug üretir.
 */
export function slugifyTurkish(input: string, maxLength = MAX_SLUG_LENGTH): string {
  const mapped = input
    .trim()
    .split('')
    .map((ch) => TR_CHAR_MAP[ch] ?? ch)
    .join('');

  return mapped
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * Tek bir etiketi temizler ve Türkçe küçük harfe normalleştirir.
 */
export function normalizeSingleTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('tr-TR')
    .slice(0, MAX_TAG_LENGTH)
    .trim();
}

/**
 * Etiket dizisini normalleştirir, boş/tekrarlanan kayıtları eler ve sınırlar.
 */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of tags) {
    const cleaned = normalizeSingleTag(raw);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= MAX_PROJECT_TAGS) break;
  }

  return result;
}

/**
 * Proje listesindeki tüm etiketleri kullanım sayısına göre sıralı döndürür.
 */
export function collectAllTags(
  projects: Array<{ tags?: string[] | null }>,
): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();

  for (const project of projects) {
    const normalized = normalizeTags(project.tags ?? []);
    for (const tag of normalized) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'tr-TR'));
}

/**
 * WhatsApp bilgi/sipariş linki üretir. Geçersiz numarada null döner.
 */
export function buildWhatsappInquiryUrl(
  phone: string | null | undefined,
  productName?: string | null,
  priceLabel?: string | null,
): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `90${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith('5')) {
    digits = `90${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) return null;

  const trimmedName = productName?.trim();
  const message = trimmedName
    ? priceLabel
      ? `Merhaba, katalogdaki "${trimmedName}" (${priceLabel}) ürünü hakkında bilgi / sipariş almak istiyorum.`
      : `Merhaba, katalogdaki "${trimmedName}" ürünü hakkında bilgi / sipariş almak istiyorum.`
    : 'Merhaba, 3D baskı ürün kataloğunuz hakkında bilgi almak istiyorum.';

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
