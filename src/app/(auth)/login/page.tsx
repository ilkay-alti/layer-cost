'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Box, Sparkles } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { Button, Card, Input, Label } from '@/components/ui/primitives';

export default function LoginPage() {
  const router = useRouter();
  const { enterDemoMode, exitDemoMode } = useWorkspace();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError('E-posta veya şifre hatalı.');
        return;
      }
      exitDemoMode();
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Giriş yapılırken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = () => {
    enterDemoMode();
    router.push('/dashboard');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] p-4">
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link
            href="/"
            className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-zinc-950"
          >
            <Box className="h-6 w-6" />
          </Link>
          <h1 className="text-xl font-bold text-zinc-50">LayerCost&apos;a Giriş Yap</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Kayıt olmadan incelemek için Demo Modu&apos;nu kullanabilirsiniz.
          </p>
        </div>

        <Button variant="primary" className="mb-5 w-full" onClick={handleDemo}>
          <Sparkles className="h-4 w-4" />
          Tek Tıkla Demo Modunda İncele
        </Button>

        <div className="relative mb-5 flex items-center">
          <div className="flex-1 border-t border-zinc-800" />
          <span className="px-3 text-xs text-zinc-500">veya hesabınızla</span>
          <div className="flex-1 border-t border-zinc-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@atolye.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
            {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-400">
          Hesabınız yok mu?{' '}
          <Link href="/register" className="font-medium text-amber-400 hover:underline">
            Kayıt Ol
          </Link>
        </p>
      </Card>
    </div>
  );
}
