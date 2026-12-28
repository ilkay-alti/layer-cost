'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Calculator,
  Disc3,
  Factory,
  FolderKanban,
  History,
  LayoutDashboard,
  Layers,
  Package,
  QrCode,
  Search,
  Settings,
  Store,
  TrendingUp,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { resolveQrTarget } from '@/lib/qr/resolve-qr';
import type {
  PrintJobDTO,
  ProjectDTO,
  SalesPartnerDTO,
  SpoolDTO,
} from '@/lib/repository/types';
import { formatGrams } from '@/lib/format';

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  href: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PAGE_ITEMS: PaletteItem[] = [
  {
    id: 'page-dashboard',
    group: 'Sayfalar',
    title: 'Kontrol Paneli',
    subtitle: 'Genel atölye özeti',
    href: '/dashboard',
    keywords: 'dashboard panel özet ana sayfa',
    icon: LayoutDashboard,
  },
  {
    id: 'page-finance',
    group: 'Sayfalar',
    title: 'Finans & Kâr-Zarar (P&L)',
    subtitle: 'Gelir, COGS, fire zararı ve nakit akışı',
    href: '/finance',
    keywords: 'finans kar zarar pnl gelir gider nakit',
    icon: TrendingUp,
  },
  {
    id: 'page-production',
    group: 'Sayfalar',
    title: 'Üretim Hattı (Kanban)',
    subtitle: 'Sırada, baskıda ve tamamlanan iş emirleri',
    href: '/production',
    keywords: 'üretim kanban baskı mrp bakım',
    icon: Factory,
  },
  {
    id: 'page-warehouse',
    group: 'Sayfalar',
    title: 'Depo Merkezi',
    subtitle: 'Mamul ürün stoğu, hammadde filament ve hızlı sayım',
    href: '/warehouse',
    keywords: 'depo warehouse stok mamul hammadde sayım',
    icon: Warehouse,
  },
  {
    id: 'page-calculator',
    group: 'Sayfalar',
    title: 'Maliyet Hesaplayıcı (.3mf / .gcode)',
    subtitle: '7 kalemli COGS ve fiyatlandırma',
    href: '/calculator',
    keywords: 'maliyet hesaplayıcı 3mf gcode cogs teklif',
    icon: Calculator,
  },
  {
    id: 'page-projects',
    group: 'Sayfalar',
    title: 'Parçalar & Mamul Stok',
    subtitle: 'Kayıtlı projeler, mamul depo ve Parça QR',
    href: '/projects',
    keywords: 'parça proje mamul stok qr',
    icon: FolderKanban,
  },
  {
    id: 'page-partners',
    group: 'Sayfalar',
    title: 'Satış Noktaları (Bayi)',
    subtitle: 'Konsinye, toptan ve bayi cari hesapları',
    href: '/partners',
    keywords: 'bayi mağaza satış noktası konsinye cari',
    icon: Store,
  },
  {
    id: 'page-deliveries',
    group: 'Sayfalar',
    title: 'Teslimatlar & Kargo',
    subtitle: 'Sevkiyat takibi ve yazdırılabilir irsaliye',
    href: '/deliveries',
    keywords: 'teslimat sevkiyat kargo irsaliye',
    icon: Truck,
  },
  {
    id: 'page-catalog',
    group: 'Sayfalar',
    title: 'Müşteri Kataloğu & Koleksiyonlar',
    subtitle: 'Grup yönetimi, müşteri sunum modu ve paylaşım linki',
    href: '/catalog',
    keywords: 'katalog vitrin müşteri grup koleksiyon etiket whatsapp pdf',
    icon: BookOpen,
  },
  {
    id: 'page-spools',
    group: 'Sayfalar',
    title: 'Makara Stoğu',
    subtitle: 'Filament envanteri ve Makara QR etiketleri',
    href: '/spools',
    keywords: 'makara filament stok pla petg abs',
    icon: Disc3,
  },
  {
    id: 'page-ams',
    group: 'Sayfalar',
    title: 'Sanal AMS',
    subtitle: 'Yazıcı slotlarına takılı makaralar',
    href: '/ams',
    keywords: 'ams slot yazıcı bambu',
    icon: Layers,
  },
  {
    id: 'page-supplies',
    group: 'Sayfalar',
    title: 'Donanım / BOM',
    subtitle: 'Mıknatıs, vida, kutu ve ek sarf malzemeleri',
    href: '/supplies',
    keywords: 'bom donanım mıknatıs vida paketleme',
    icon: Package,
  },
  {
    id: 'page-jobs',
    group: 'Sayfalar',
    title: 'Baskı Kayıtları',
    subtitle: 'Geçmiş baskılar ve stok düşüm iadeleri',
    href: '/jobs',
    keywords: 'baskı geçmişi kayıt log',
    icon: History,
  },
  {
    id: 'page-settings',
    group: 'Sayfalar',
    title: 'Ayarlar & Yazıcılar',
    subtitle: 'Elektrik, işçilik, yazıcılar ve JSON yedek',
    href: '/settings',
    keywords: 'ayarlar yazıcı elektrik yedek json',
    icon: Settings,
  },
];

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const router = useRouter();
  const { repo, isReady } = useWorkspace();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [partners, setPartners] = useState<SalesPartnerDTO[]>([]);
  const [jobs, setJobs] = useState<PrintJobDTO[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open || !isReady) return;
    let active = true;
    Promise.all([repo.listProjects(), repo.listSpools(), repo.listPartners(), repo.listJobs()])
      .then(([pr, sp, pa, jb]) => {
        if (!active) return;
        setProjects(pr);
        setSpools(sp);
        setPartners(pa);
        setJobs(jb);
      })
      .catch(() => {
        // Ağ hatasında sayfa kısayolları ile devam et
      });
    return () => {
      active = false;
    };
  }, [open, isReady, repo]);

  const directQr = useMemo(() => resolveQrTarget(query), [query]);

  const items = useMemo<PaletteItem[]>(() => {
    const dynamic: PaletteItem[] = [
      ...projects.map((p) => ({
        id: `proj-${p.id}`,
        group: 'Parçalar & QR',
        title: p.name,
        subtitle: [
          p.group ? p.group.name : null,
          `QR: ${p.qrToken}`,
          `Depo: ${p.warehouseStockQty} adet`,
          (p.tags ?? []).length > 0 ? p.tags.map((t) => `#${t}`).join(' ') : null,
        ]
          .filter(Boolean)
          .join(' · '),
        href: `/p/${encodeURIComponent(p.qrToken)}`,
        keywords: `${p.name} ${p.qrToken} ${p.sku ?? ''} ${p.group?.name ?? ''} ${(p.tags ?? []).join(' ')}`,
        icon: QrCode,
      })),
      ...spools
        .filter((s) => s.status !== 'ARCHIVED')
        .map((s) => ({
          id: `spool-${s.id}`,
          group: 'Makaralar & QR',
          title: `${s.brand} ${s.name}`,
          subtitle: `${s.material} · Kalan: ${formatGrams(s.remainingGrams)} · QR: ${s.qrToken}`,
          href: `/s/${encodeURIComponent(s.qrToken)}`,
          keywords: `${s.brand} ${s.name} ${s.material} ${s.qrToken} ${s.colorName ?? ''}`,
          icon: Disc3,
        })),
      ...partners.map((p) => ({
        id: `partner-${p.id}`,
        group: 'Satış Noktaları',
        title: p.name,
        subtitle: `${p.location ?? p.type} · Bayide: ${p.summary.currentStockQty} adet`,
        href: `/partners/${p.id}`,
        keywords: `${p.name} ${p.location ?? ''} ${p.contactName ?? ''}`,
        icon: Store,
      })),
      ...jobs
        .filter((j) => j.status === 'QUEUED' || j.status === 'PRINTING')
        .map((j) => ({
          id: `job-${j.id}`,
          group: 'Aktif İş Emirleri',
          title: j.title,
          subtitle: `${j.status === 'PRINTING' ? 'Baskıda' : 'Sırada'} · ${j.quantity} adet`,
          href: '/production',
          keywords: `${j.title} ${j.status} üretim`,
          icon: Factory,
        })),
    ];

    const all = [...dynamic, ...PAGE_ITEMS];
    const trimmed = query.trim().toLowerCase();
    const filtered = trimmed
      ? all.filter(
          (item) =>
            item.title.toLowerCase().includes(trimmed) ||
            item.subtitle.toLowerCase().includes(trimmed) ||
            item.keywords.toLowerCase().includes(trimmed),
        )
      : [...PAGE_ITEMS.slice(0, 6), ...dynamic.slice(0, 6)];

    if (directQr) {
      return [
        {
          id: `direct-qr-${directQr.token}`,
          group: 'Doğrudan QR Erişimi',
          title:
            directQr.kind === 'part'
              ? `Parça QR Ekranını Aç: ${directQr.token}`
              : `Makara QR Ekranını Aç: ${directQr.token}`,
          subtitle: directQr.href,
          href: directQr.href,
          keywords: directQr.token,
          icon: QrCode,
        },
        ...filtered.slice(0, 12),
      ];
    }

    return filtered.slice(0, 14);
  }, [projects, spools, partners, jobs, query, directQr]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  if (!open) return null;

  const navigate = (href: string) => {
    onOpenChange(false);
    setQuery('');
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length > 0 ? (prev - 1 + items.length) % items.length : 0,
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = items[activeIndex];
      if (selected) {
        navigate(selected.href);
      } else if (directQr) {
        navigate(directQr.href);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı Arama ve Komut Paleti"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Parça, makara, bayi, sayfa ara veya QR kodu yapıştır..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Aramayı kapat"
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              Eşleşen kayıt veya sayfa bulunamadı.
            </p>
          ) : (
            <ul className="space-y-1">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigate(item.href)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'bg-amber-500/15 text-amber-200'
                          : 'text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0 text-amber-400" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {item.title}
                          </span>
                          <span className="block truncate text-[11px] text-zinc-500">
                            {item.subtitle}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        {item.group}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800/80 bg-zinc-900/40 px-4 py-2 text-[11px] text-zinc-500">
          <span>↑↓ Gezin · Enter Aç · Esc Kapat</span>
          <span className="font-mono">LC-PART-* / LC-*</span>
        </div>
      </div>
    </div>
  );
}
