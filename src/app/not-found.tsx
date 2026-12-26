import Link from 'next/link';
import { Box, Home, LayoutDashboard, Warehouse } from 'lucide-react';
import { Button, Card } from '@/components/ui/primitives';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-100">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
          <Box className="h-6 w-6" />
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-amber-400">404</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-50">
          Sayfa Bulunamadı
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Aradığınız sayfa veya QR bağlantısı taşınmış ya da silinmiş olabilir.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/dashboard">
            <Button className="w-full sm:w-auto">
              <LayoutDashboard className="h-4 w-4" />
              Kontrol Paneli
            </Button>
          </Link>
          <Link href="/warehouse">
            <Button variant="secondary" className="w-full sm:w-auto">
              <Warehouse className="h-4 w-4" />
              Depo Merkezi
            </Button>
          </Link>
          <Link href="/">
            <Button variant="ghost" className="w-full sm:w-auto">
              <Home className="h-4 w-4" />
              Ana Sayfa
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
