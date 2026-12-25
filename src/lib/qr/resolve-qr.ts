export interface ResolvedQrTarget {
  kind: 'part' | 'spool';
  token: string;
  href: string;
}

/**
 * Ham QR metnini, tam URL'yi veya kısa kodu LayerCost iç rotasına çözümler.
 * Örnekler:
 * - "https://layercost.app/p/LC-PART-ORG-01" -> /p/LC-PART-ORG-01
 * - "/s/LC-PLA-KOMUR-01"                     -> /s/LC-PLA-KOMUR-01
 * - "LC-PART-ORG-01"                         -> /p/LC-PART-ORG-01
 * - "LC-PLA-KOMUR-01"                        -> /s/LC-PLA-KOMUR-01
 */
export function resolveQrTarget(rawInput: string): ResolvedQrTarget | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const pathMatch = trimmed.match(/(?:^|\/)(p|s)\/([A-Za-z0-9_-]{3,80})(?:[/?#]|$)/);
  if (pathMatch) {
    const seg = pathMatch[1];
    const token = pathMatch[2]!;
    if (seg === 'p') {
      return { kind: 'part', token, href: `/p/${encodeURIComponent(token)}` };
    }
    return { kind: 'spool', token, href: `/s/${encodeURIComponent(token)}` };
  }

  if (/^LC-PART-[A-Za-z0-9_-]{2,64}$/i.test(trimmed)) {
    const token = trimmed.toUpperCase();
    return { kind: 'part', token, href: `/p/${encodeURIComponent(token)}` };
  }

  if (/^LC-[A-Za-z0-9_-]{3,64}$/i.test(trimmed)) {
    const token = trimmed.toUpperCase();
    return { kind: 'spool', token, href: `/s/${encodeURIComponent(token)}` };
  }

  return null;
}
