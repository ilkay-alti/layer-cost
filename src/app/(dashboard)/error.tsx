'use client';

import Link from 'next/link';
import { AlertTriangle, LayoutDashboard, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/components/ui/primitives';

export default function DashboardErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[55vh] items-center justify-center px-4">
      <Card className="w-full max-w-md border-red-500/30 p-7 text-center">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-zinc-50">Modül Yüklenirken Hata Oluştu</h2>
        <p className="mt-2 text-xs text-zinc-400">
          {error.message || 'İstek işlenirken beklenmeyen bir hata meydana geldi.'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button size="sm" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Yeniden Dene
          </Button>
          <Link href="/dashboard">
            <Button size="sm" variant="secondary">
              <LayoutDashboard className="h-4 w-4" />
              Kontrol Paneli
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
