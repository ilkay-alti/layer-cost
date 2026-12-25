import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { DEMO_COOKIE_NAME, WorkspaceProvider } from '@/hooks/use-workspace';
import './globals.css';

export const metadata: Metadata = {
  title: 'LayerCost — 3D Baskı Stok ve Maliyet Yönetimi',
  description:
    'Bambu Studio ve OrcaSlicer .3mf/.gcode dosyalarından tarayıcı içi 7 kalemli üretim maliyeti, kâr/satış fiyatı ve Sanal AMS stok yönetimi.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialIsDemo = cookieStore.get(DEMO_COOKIE_NAME)?.value === '1';

  return (
    <html lang="tr" className="dark">
      <body className="min-h-screen bg-[#09090b] font-sans text-[#fafafa] antialiased selection:bg-amber-500/30 selection:text-amber-100">
        <WorkspaceProvider initialIsDemo={initialIsDemo}>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
