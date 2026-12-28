'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  Box,
  BookOpen,
  Calculator,
  Disc3,
  Factory,
  FolderKanban,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  MailWarning,
  Menu,
  Package,
  QrCode,
  RefreshCw,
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
      { href: '/catalog', label: 'Müşteri Kataloğu', icon: BookOpen },
    ],
  },
  {
    heading: 'Sistem',
    items: [{ href: '/settings', label: 'Ayarlar', icon: Settings }],
  },
];

export interface DashboardShellUser {
  name?: string | null;
  email?: string | null;
  emailVerified?: boolean;
}

export function DashboardShell({
  user,
  children,
}: {
  user?: DashboardShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { lowStockCount } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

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

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut({ callbackUrl: '/login' });
    } finally {
      setSigningOut(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user?.email) return;
    setSendingVerify(true);
    setVerifyFeedback(null);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      setVerifyFeedback(
        response.ok
          ? (data.message ?? 'Doğrulama bağlantısı gönderildi.')
          : (data.error ?? 'Doğrulama bağlantısı gönderilemedi.'),
      );
    } catch {
      setVerifyFeedback('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setSendingVerify(false);
    }
  };

  const displayName = user?.name?.trim() || 'Atölye Hesabı';
  const displayEmail = user?.email?.trim() || null;
  const showVerifyBanner =
    Boolean(user?.email) && user?.emailVerified === false && !bannerDismissed;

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
        <div className="space-y-2 border-t border-zinc-800/90 p-3">
          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 px-3 py-2">
            <p className="truncate text-xs font-semibold text-zinc-100">{displayName}</p>
            {displayEmail ? (
              <p className="truncate text-[11px] text-zinc-400">{displayEmail}</p>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? 'Çıkış yapılıyor...' : 'Oturumu Kapat'}
          </Button>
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
            <div className="space-y-2 border-t border-zinc-800/90 p-3">
              <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 px-3 py-2">
                <p className="truncate text-xs font-semibold text-zinc-100">{displayName}</p>
                {displayEmail ? (
                  <p className="truncate text-[11px] text-zinc-400">{displayEmail}</p>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
              >
                <LogOut className="h-4 w-4" />
                {signingOut ? 'Çıkış yapılıyor...' : 'Oturumu Kapat'}
              </Button>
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
            <Badge tone="emerald">Canlı Çalışma Alanı</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          {showVerifyBanner ? (
            <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p>
                    E-posta adresiniz henüz doğrulanmadı. Hesap güvenliği için isteğe bağlı
                    olarak doğrulayabilirsiniz.
                  </p>
                  {verifyFeedback ? (
                    <p className="mt-1 font-medium text-emerald-300">{verifyFeedback}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleSendVerification()}
                  disabled={sendingVerify}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${sendingVerify ? 'animate-spin' : ''}`} />
                  {sendingVerify ? 'Gönderiliyor...' : 'Doğrulama Bağlantısı Gönder'}
                </Button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  className="rounded-md p-1 text-amber-200/70 transition-colors hover:bg-amber-500/20 hover:text-amber-100"
                  aria-label="Uyarıyı kapat"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
          {children}
        </main>
      </div>

      {paletteOpen ? <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} /> : null}
      {qrOpen ? <QrScannerModal open={qrOpen} onClose={() => setQrOpen(false)} /> : null}
    </div>
  );
}
