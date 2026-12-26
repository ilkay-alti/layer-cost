'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Box,
  Calculator,
  Disc3,
  Factory,
  FolderKanban,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Package,
  QrCode,
  RotateCcw,
  Search,
  Settings,
  Store,
  TrendingUp,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { Badge, Button } from '@/components/ui/primitives';

const CommandPalette = dynamic(
  () => import('@/components/layout/command-palette').then((m) => m.CommandPalette),
  { ssr: false },
);

const QrScannerModal = dynamic(
  () => import('@/components/layout/qr-scanner-modal').then((m) => m.QrScannerModal),
  { ssr: false },
);

interface NavGroup {
  heading: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    showLowStock?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Genel Bakış',
    items: [
      { href: '/dashboard', label: 'Kontrol Paneli', icon: LayoutDashboard },
      { href: '/finance', label: 'Finans & Kâr-Zarar', icon: TrendingUp },
    ],
  },
  {
    heading: '1. Üretim',
    items: [
      { href: '/production', label: 'Üretim Hattı', icon: Factory },
      { href: '/calculator', label: 'Maliyet Hesaplayıcı', icon: Calculator },
      { href: '/ams', label: 'Sanal AMS', icon: Layers },
      { href: '/jobs', label: 'Baskı Kayıtları', icon: History },
    ],
  },
  {
    heading: '2. Depo',
    items: [
      { href: '/warehouse', label: 'Depo Merkezi', icon: Warehouse },
      { href: '/projects', label: 'Parçalar & Mamul Stok', icon: FolderKanban },
      { href: '/spools', label: 'Makara Stoğu', icon: Disc3, showLowStock: true },
      { href: '/supplies', label: 'Donanım / BOM', icon: Package },
    ],
  },
  {
    heading: '3. Dağıtım',
    items: [
      { href: '/partners', label: 'Satış Noktaları (Bayi)', icon: Store },
      { href: '/deliveries', label: 'Teslimatlar & Kargo', icon: Truck },
    ],
  },
  {
    heading: 'Sistem',
    items: [{ href: '/settings', label: 'Ayarlar', icon: Settings }],
  },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDemo, lowStockCount, resetDemoData, exitDemoMode } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleExitDemo = () => {
    exitDemoMode();
    router.push('/');
  };

  const renderNav = (onNavigate?: () => void) => (
    <nav className="space-y-5 px-3 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.heading}>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            {group.heading}
          </p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'border border-amber-500/30 bg-amber-500/15 text-amber-300'
                      : 'border border-transparent text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.showLowStock && lowStockCount > 0 ? (
                    <Badge tone="red" className="px-1.5 py-0 text-[10px]">
                      {lowStockCount}
                    </Badge>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-zinc-800/90 bg-[#0d0d10] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-zinc-800/90 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-zinc-950">
            <Box className="h-5 w-5" />
          </div>
          <div>
            <Link href="/dashboard" className="text-base font-bold tracking-tight text-zinc-50">
              LayerCost
            </Link>
            <p className="text-[11px] text-zinc-500">Üretim · Depo · Dağıtım</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNav()}</div>
        <div className="border-t border-zinc-800/90 p-3">
          {isDemo ? (
            <div className="space-y-2 rounded-lg border border-amber-500/25 bg-amber-500/10 p-3">
              <p className="text-xs font-medium text-amber-200">Canlı Demo Modu</p>
              <p className="text-[11px] text-amber-200/75">
                Değişiklikler yalnızca tarayıcınızda saklanır.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={resetDemoData}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Sıfırla
                </Button>
                <Button size="sm" variant="ghost" onClick={handleExitDemo} title="Çıkış">
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <Link href="/api/auth/signout">
              <Button variant="ghost" size="sm" className="w-full justify-start">
                <LogOut className="h-4 w-4" />
                Oturumu Kapat
              </Button>
            </Link>
          )}
        </div>
      </aside>

      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-72 flex-col bg-[#0d0d10] shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-zinc-800 px-5">
              <span className="flex items-center gap-2 font-bold text-zinc-50">
                <Box className="h-5 w-5 text-amber-400" />
                LayerCost
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Menüyü kapat"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNav(() => setMobileOpen(false))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-zinc-800/90 bg-[#09090b]/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Menüyü aç"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-sm font-semibold text-zinc-200 lg:hidden">LayerCost</span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100 sm:flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Parça, makara, bayi veya QR ara...</span>
              <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="sm:hidden"
              onClick={() => setPaletteOpen(true)}
              aria-label="Hızlı arama"
            >
              <Search className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setQrOpen(true)}
              title="Kamera veya kod ile QR tara"
            >
              <QrCode className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">QR Tara</span>
            </Button>
            {isDemo ? (
              <>
                <Badge tone="amber">Demo Modu</Badge>
                <Link href="/login">
                  <Button variant="secondary" size="sm">
                    Giriş Yap
                  </Button>
                </Link>
              </>
            ) : (
              <Badge tone="emerald">Canlı Çalışma Alanı</Badge>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>

      {paletteOpen ? <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} /> : null}
      {qrOpen ? <QrScannerModal open={qrOpen} onClose={() => setQrOpen(false)} /> : null}
    </div>
  );
}
