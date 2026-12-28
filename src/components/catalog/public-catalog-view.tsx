'use client';

import { useMemo, useState } from 'react';
import { Box, MessageCircle, Printer, Search, Sparkles, Tag, X } from 'lucide-react';
import {
  filterPublicCatalogItems,
  type PublicCatalogDTO,
  type PublicCatalogItemDTO,
} from '@/lib/catalog/public-catalog';
import { buildWhatsappInquiryUrl } from '@/lib/catalog/tags';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

interface PublicCatalogViewProps {
  catalog: PublicCatalogDTO;
  initialGroupSlug?: string | null;
  initialTag?: string | null;
  previewBanner?: React.ReactNode;
}

export function PublicCatalogView({
  catalog,
  initialGroupSlug = null,
  initialTag = null,
  previewBanner,
}: PublicCatalogViewProps) {
  const [activeGroup, setActiveGroup] = useState<string>(initialGroupSlug || '');
  const [activeTag, setActiveTag] = useState<string>(initialTag || '');
  const [query, setQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<PublicCatalogItemDTO | null>(null);

  const hasUngrouped = useMemo(
    () => catalog.items.some((item) => item.group === null),
    [catalog],
  );

  const filteredItems = useMemo(
    () =>
      filterPublicCatalogItems(catalog.items, {
        groupSlug: activeGroup || null,
        tag: activeTag || null,
        query,
      }),
    [catalog.items, activeGroup, activeTag, query],
  );

  const syncUrlParams = (nextGroup: string, nextTag: string) => {
    if (typeof window === 'undefined' || previewBanner) return;
    const url = new URL(window.location.href);
    if (nextGroup) url.searchParams.set('group', nextGroup);
    else url.searchParams.delete('group');
    if (nextTag) url.searchParams.set('tag', nextTag);
    else url.searchParams.delete('tag');
    window.history.replaceState({}, '', url.toString());
  };

  const handleGroupChange = (slug: string) => {
    setActiveGroup(slug);
    syncUrlParams(slug, activeTag);
  };

  const handleTagChange = (tag: string) => {
    const next = activeTag === tag ? '' : tag;
    setActiveTag(next);
    syncUrlParams(activeGroup, next);
  };

  const generalWhatsappUrl = buildWhatsappInquiryUrl(catalog.whatsappPhone);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 print:bg-white print:text-zinc-900">
      {previewBanner ? <div className="print:hidden">{previewBanner}</div> : null}

      <header className="border-b border-zinc-800/80 bg-zinc-950/90 print:border-zinc-300 print:bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 print:border-zinc-400 print:bg-transparent print:text-zinc-700">
                <Sparkles className="h-3 w-3" />
                Ürün Kataloğu
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-zinc-50 print:text-zinc-900">
                {catalog.title}
              </h1>
              {catalog.subtitle ? (
                <p className="max-w-2xl text-sm text-zinc-400 print:text-zinc-600">
                  {catalog.subtitle}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
              >
                <Printer className="h-4 w-4" />
                PDF / Yazdır
              </button>
              {generalWhatsappUrl ? (
                <a
                  href={generalWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp İletişim
                </a>
              ) : null}
            </div>
          </div>

          <div className="mt-6 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleGroupChange('')}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                  activeGroup === ''
                    ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                )}
              >
                Tümü ({catalog.items.length})
              </button>
              {catalog.groups.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => handleGroupChange(grp.slug)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                    activeGroup === grp.slug
                      ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: grp.colorHex }}
                  />
                  {grp.name} ({grp.itemCount})
                </button>
              ))}
              {hasUngrouped && catalog.groups.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleGroupChange('__ungrouped__')}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                    activeGroup === '__ungrouped__'
                      ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                  )}
                >
                  Diğer Ürünler
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ürün, koleksiyon veya etiket ara..."
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              {catalog.tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-zinc-500" />
                  {catalog.tags.slice(0, 10).map(({ tag, count }) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagChange(tag)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                        activeTag === tag
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                      )}
                    >
                      #{tag} ({count})
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-12 text-center">
            <Box className="mx-auto h-8 w-8 text-zinc-600" />
            <h2 className="mt-3 text-base font-semibold text-zinc-200">
              Seçili filtreye uygun ürün bulunamadı
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Farklı bir koleksiyon veya arama terimi deneyebilirsiniz.
            </p>
            {activeGroup || activeTag || query ? (
              <button
                type="button"
                onClick={() => {
                  setActiveGroup('');
                  setActiveTag('');
                  setQuery('');
                  syncUrlParams('', '');
                }}
                className="mt-4 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                Filtreleri Temizle
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-4">
            {filteredItems.map((item) => {
              const priceLabel =
                item.price !== null ? formatCurrency(item.price, item.currency) : null;
              return (
                <article
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className="group cursor-pointer overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80 transition-all hover:border-amber-500/40 hover:bg-zinc-900 print:break-inside-avoid print:border-zinc-300 print:bg-white"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-950 print:bg-zinc-100">
                    {item.thumbnailDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.name}
                        className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Box className="h-12 w-12 text-zinc-700" />
                      </div>
                    )}
                    {item.group ? (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-950/85 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200 backdrop-blur-sm print:border-zinc-400 print:bg-white print:text-zinc-900">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.group.colorHex }}
                        />
                        {item.group.name}
                      </span>
                    ) : null}
                    {item.availability ? (
                      <span
                        className={cn(
                          'absolute right-3 top-3 rounded-full px-2 py-0.5 text-[11px] font-medium backdrop-blur-sm',
                          item.availability === 'IN_STOCK'
                            ? 'border border-emerald-500/40 bg-emerald-950/80 text-emerald-300 print:border-emerald-700 print:bg-emerald-50 print:text-emerald-800'
                            : 'border border-zinc-700 bg-zinc-950/80 text-zinc-300 print:border-zinc-400 print:bg-zinc-100 print:text-zinc-700',
                        )}
                      >
                        {item.availability === 'IN_STOCK' ? 'Stokta Var' : 'Sipariş Üzerine'}
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-3 p-4">
                    <div>
                      <h2 className="text-base font-semibold text-zinc-100 group-hover:text-amber-300 print:text-zinc-900">
                        {item.name}
                      </h2>
                      {item.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-zinc-400 print:text-zinc-600">
                          {item.description}
                        </p>
                      ) : null}
                    </div>

                    {item.colors.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.colors.map((c, idx) => (
                          <span
                            key={`${c.material}-${c.colorHex}-${idx}`}
                            className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] text-zinc-400 print:border-zinc-300 print:bg-zinc-50 print:text-zinc-700"
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-zinc-600/70"
                              style={{ backgroundColor: c.colorHex }}
                            />
                            {c.material}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {item.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1 print:hidden">
                        {item.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="text-[11px] text-zinc-500">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between border-t border-zinc-800/80 pt-3 print:border-zinc-300">
                      <span className="text-lg font-bold text-amber-400 print:text-zinc-900">
                        {priceLabel ?? 'Fiyat İçin Sorunuz'}
                      </span>
                      <span className="text-xs font-medium text-zinc-400 group-hover:text-zinc-200 print:hidden">
                        Detay →
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <footer className="mt-8 border-t border-zinc-900 py-6 text-center text-xs text-zinc-500 print:border-zinc-300 print:text-zinc-600">
        {catalog.title} · 3D Baskı Ürün Kataloğu
      </footer>

      {selectedItem ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm print:hidden"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] bg-zinc-950">
              {selectedItem.thumbnailDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedItem.thumbnailDataUrl}
                  alt={selectedItem.name}
                  className="h-full w-full object-contain p-4"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Box className="h-16 w-16 text-zinc-700" />
                </div>
              )}
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setSelectedItem(null)}
                className="absolute right-3 top-3 rounded-full border border-zinc-700 bg-zinc-950/90 p-1.5 text-zinc-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  {selectedItem.group ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: selectedItem.group.colorHex }}
                      />
                      {selectedItem.group.name}
                    </span>
                  ) : null}
                  <h2 className="mt-0.5 text-xl font-bold text-zinc-50">{selectedItem.name}</h2>
                </div>
                {selectedItem.availability ? (
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-medium',
                      selectedItem.availability === 'IN_STOCK'
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border border-zinc-700 bg-zinc-800 text-zinc-300',
                    )}
                  >
                    {selectedItem.availability === 'IN_STOCK'
                      ? 'Stokta Var'
                      : 'Sipariş Üzerine'}
                  </span>
                ) : null}
              </div>

              {selectedItem.description ? (
                <p className="text-sm leading-relaxed text-zinc-300">
                  {selectedItem.description}
                </p>
              ) : null}

              {selectedItem.colors.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-zinc-500">Renk &amp; Materyal</div>
                  <div className="flex flex-wrap gap-2">
                    {selectedItem.colors.map((c, idx) => (
                      <span
                        key={`${c.material}-${c.colorHex}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300"
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-zinc-600"
                          style={{ backgroundColor: c.colorHex }}
                        />
                        {c.material}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {selectedItem.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-xs text-zinc-400"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
                <div className="text-2xl font-bold text-amber-400">
                  {selectedItem.price !== null
                    ? formatCurrency(selectedItem.price, selectedItem.currency)
                    : 'Fiyat İçin Sorunuz'}
                </div>
                {(() => {
                  const priceLabel =
                    selectedItem.price !== null
                      ? formatCurrency(selectedItem.price, selectedItem.currency)
                      : null;
                  const waUrl = buildWhatsappInquiryUrl(
                    catalog.whatsappPhone,
                    selectedItem.name,
                    priceLabel,
                  );
                  if (!waUrl) return null;
                  return (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp ile Bilgi / Sipariş Al
                    </a>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
