'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { CheckCircle2, MailWarning, RefreshCw } from 'lucide-react';
import { AuthCardShell, PasswordField } from '@/components/auth/auth-card-shell';
import { sanitizeCallbackUrl } from '@/lib/auth/callback-url';
import { Button, Input, Label } from '@/components/ui/primitives';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const verified = searchParams.get('verified') === '1';
  const reset = searchParams.get('reset') === '1';
  const registered = searchParams.get('registered') === '1';
  const callbackUrl = sanitizeCallbackUrl(searchParams.get('callbackUrl'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendMessage(null);
    setNeedsVerification(false);
    setLoading(true);
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (result?.code === 'email_not_verified') {
        setNeedsVerification(true);
        setError('Giriş yapabilmek için önce e-posta adresinizi doğrulamanız gerekiyor.');
        return;
      }

      if (result?.error) {
        setError('E-posta veya şifre hatalı.');
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError('Giriş yapılırken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setError('Lütfen önce e-posta adresinizi girin.');
      return;
    }
    setResending(true);
    setResendMessage(null);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Doğrulama bağlantısı gönderilemedi.');
        return;
      }
      setResendMessage(
        data.message ??
          'Yeni doğrulama bağlantısı gönderildi. Lütfen gelen kutunuzu kontrol edin.',
      );
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCardShell
      title="LayerCost'a Giriş Yap"
      subtitle="Atölye yönetim panelinize erişmek için hesabınızla oturum açın."
      footer={
        <>
          Hesabınız yok mu?{' '}
          <Link href="/register" className="font-medium text-amber-400 hover:underline">
            Kayıt Ol
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {registered ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz; e-posta doğrulamasını isteğe
              bağlı olarak daha sonra tamamlayabilirsiniz.
            </span>
          </div>
        ) : null}

        {verified ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>E-posta adresiniz doğrulandı. Şimdi giriş yapabilirsiniz.</span>
          </div>
        ) : null}

        {reset ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz.</span>
          </div>
        ) : null}

        {error ? (
          <div
            className={`space-y-2 rounded-lg border p-3 text-xs ${
              needsVerification
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-red-500/30 bg-red-500/10 text-red-300'
            }`}
          >
            <div className="flex items-start gap-2">
              {needsVerification ? <MailWarning className="mt-0.5 h-4 w-4 shrink-0" /> : null}
              <span>{error}</span>
            </div>
            {needsVerification ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => void handleResendVerification()}
                disabled={resending}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Gönderiliyor...' : 'Doğrulama E-postasını Tekrar Gönder'}
              </Button>
            ) : null}
          </div>
        ) : null}

        {resendMessage ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {resendMessage}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="email">E-posta</Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@atolye.com"
          />
        </div>

        <div className="space-y-1.5">
          <PasswordField
            id="password"
            label="Şifre"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
          />
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs text-amber-400 hover:underline">
              Şifremi Unuttum?
            </Link>
          </div>
        </div>

        <Button type="submit" variant="primary" className="w-full" disabled={loading}>
          {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
        </Button>
      </form>
    </AuthCardShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090b] p-4 text-sm text-zinc-400">
          Yükleniyor...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
