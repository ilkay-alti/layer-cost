'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AuthCardShell, PasswordField } from '@/components/auth/auth-card-shell';
import { Button } from '@/components/ui/primitives';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <AuthCardShell
        title="Geçersiz Sıfırlama Bağlantısı"
        subtitle="Şifre sıfırlama bağlantısı eksik veya hatalı görünüyor."
        footer={
          <Link href="/login" className="font-medium text-amber-400 hover:underline">
            Giriş Sayfasına Dön
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Lütfen e-postanızdaki bağlantıya yeniden tıklayın veya yeni bir sıfırlama talebi
              oluşturun.
            </span>
          </div>
          <Link href="/forgot-password" className="block">
            <Button variant="primary" className="w-full">
              Yeni Sıfırlama Bağlantısı İste
            </Button>
          </Link>
        </div>
      </AuthCardShell>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Girdiğiniz şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Şifre sıfırlanamadı.');
        return;
      }
      setDone(true);
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Yeni Şifre Belirle"
      subtitle="Hesabınız için güçlü ve yeni bir şifre oluşturun."
      footer={
        <Link href="/login" className="font-medium text-amber-400 hover:underline">
          Giriş Sayfasına Dön
        </Link>
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
            <CheckCircle2 className="h-9 w-9 text-emerald-400" />
            <p className="text-sm text-emerald-200">
              Şifreniz başarıyla güncellendi. Artık yeni şifrenizle giriş yapabilirsiniz.
            </p>
          </div>
          <Link href="/login?reset=1" className="block">
            <Button variant="primary" className="w-full">
              Giriş Yap
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}

          <PasswordField
            id="new-password"
            label="Yeni Şifre"
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={setPassword}
            placeholder="En az 8 karakter, harf ve rakam"
            showStrength
          />

          <PasswordField
            id="confirm-new-password"
            label="Yeni Şifre Tekrarı"
            autoComplete="new-password"
            minLength={8}
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Yeni şifrenizi tekrar girin"
          />

          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Güncelleniyor...' : 'Şifremi Güncelle'}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090b] p-4 text-sm text-zinc-400">
          Yükleniyor...
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
