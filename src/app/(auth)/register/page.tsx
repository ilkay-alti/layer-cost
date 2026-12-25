'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Box, Sparkles } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { Button, Card, Input, Label } from '@/components/ui/primitives';

export default function RegisterPage() {
  const router = useRouter();
  const { enterDemoMode } = useWorkspace();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Kayıt oluşturulamadı.');
        return;
      }
      router.push('/login');
    } catch {
      setError('Sunucuya bağlanılamadı. Demo Modunu deneyebilirsiniz.');
    } finally {
      setLoading(false);
    }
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
          <h1 className="text-xl font-bold text-zinc-50">Hesap Oluştur</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Verilerinizin bulutta saklanması için ücretsiz hesap açın.
          </p>
        </div>

        <Button
          variant="primary"
          className="mb-5 w-full"
          onClick={() => {
            enterDemoMode();
            router.push('/dashboard');
          }}
        >
          <Sparkles className="h-4 w-4" />
          Kayıtsız Demo Modunu Başlat
        </Button>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="name">Ad Soyad / Atölye Adı</Label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Atölye 3D"
            />
          </div>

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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
            />
          </div>

          <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
            {loading ? 'Hesap oluşturuluyor...' : 'Kayıt Ol'}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-400">
          Zaten hesabınız var mı?{' '}
          <Link href="/login" className="font-medium text-amber-400 hover:underline">
            Giriş Yap
          </Link>
        </p>
      </Card>
    </div>
  );
}
