import type { Metadata } from 'next';
import { WorkspaceProvider } from '@/hooks/use-workspace';
import { ToastProvider } from '@/components/ui/toast-provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'LayerCost — 3D Baskı Stok ve Maliyet Yönetimi',
  description:
    'Bambu Studio ve OrcaSlicer .3mf/.gcode dosyalarından tarayıcı içi 7 kalemli üretim maliyeti, kâr/satış fiyatı ve Sanal AMS stok yönetimi.',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
  appleWebApp: {
    capable: true,
    title: 'LayerCost',
    statusBarStyle: 'black-translucent',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="dark">
      <body className="min-h-screen bg-[#09090b] font-sans text-[#fafafa] antialiased selection:bg-amber-500/30 selection:text-amber-100">
        <ToastProvider>
          <WorkspaceProvider initialIsDemo={false}>{children}</WorkspaceProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
