'use client';

import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/components/ui/primitives';

export default function RootErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-100">
      <Card className="w-full max-w-md border-red-500/30 p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-zinc-50">Beklenmeyen Bir Hata Oluştu</h1>
        <p className="mt-2 text-xs text-zinc-400">
          {error.message || 'Sayfa yüklenirken teknik bir sorun yaşandı.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Tekrar Dene
          </Button>
          <Link href="/">
            <Button variant="secondary">
              <Home className="h-4 w-4" />
              Ana Sayfa
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
