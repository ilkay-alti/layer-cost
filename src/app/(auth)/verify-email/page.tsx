'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, MailX, RefreshCw } from 'lucide-react';
import { AuthCardShell } from '@/components/auth/auth-card-shell';
import { Button, Input, Label } from '@/components/ui/primitives';

type VerifyStatus = 'verifying' | 'success' | 'error' | 'idle';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const submittedTokenRef = useRef<string | null>(null);

  const [status, setStatus] = useState<VerifyStatus>(token ? 'verifying' : 'idle');
  const [message, setMessage] = useState<string>('');

  const [email, setEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus('idle');
      return;
    }
    if (submittedTokenRef.current === token) {
      return;
    }
    submittedTokenRef.current = token;
    setStatus('verifying');

    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { message?: string; error?: string };
        if (!res.ok) {
          setStatus('error');
          setMessage(data.error ?? 'Doğrulama bağlantısı geçersiz veya süresi dolmuş.');
          return;
        }
        setStatus('success');
        setMessage(
          data.message ?? 'E-posta adresiniz başarıyla doğrulandı. Artık giriş yapabilirsiniz.',
        );
      })
      .catch(() => {
        setStatus('error');
        setMessage('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
      });
  }, [token]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendFeedback(null);
    setResending(true);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setResendFeedback({
          tone: 'err',
          text: data.error ?? 'Doğrulama bağlantısı gönderilemedi.',
        });
        return;
      }
      setResendFeedback({
        tone: 'ok',
        text: data.message ?? 'Yeni doğrulama bağlantısı gönderildi.',
      });
    } catch {
      setResendFeedback({
        tone: 'err',
        text: 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.',
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCardShell
      title="E-posta Doğrulama"
      subtitle="Hesabınızı aktifleştirmek için e-posta doğrulama işlemini tamamlayın."
      footer={
        <Link href="/login" className="font-medium text-amber-400 hover:underline">
          Giriş Sayfasına Dön
        </Link>
      }
    >
      <div className="space-y-5">
        {status === 'verifying' ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-6 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
            <p className="text-sm text-zinc-200">E-posta adresiniz doğrulanıyor...</p>
          </div>
        ) : null}

        {status === 'success' ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-400" />
              <p className="text-sm font-medium text-emerald-200">{message}</p>
            </div>
            <Link href="/login?verified=1" className="block">
              <Button variant="primary" className="w-full">
                Giriş Yap
              </Button>
            </Link>
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-center">
            <MailX className="h-8 w-8 text-red-400" />
            <p className="text-sm text-red-200">{message}</p>
            <p className="text-xs text-zinc-400">
              Aşağıdan yeni bir doğrulama bağlantısı talep edebilirsiniz.
            </p>
          </div>
        ) : null}

        {status === 'error' || status === 'idle' ? (
          <form onSubmit={handleResend} className="space-y-3">
            {resendFeedback ? (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  resendFeedback.tone === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}
              >
                {resendFeedback.text}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="verify-email">E-posta Adresiniz</Label>
              <Input
                id="verify-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@atolye.com"
              />
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={resending}>
              <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
              {resending ? 'Gönderiliyor...' : 'Yeni Doğrulama Bağlantısı Gönder'}
            </Button>
          </form>
        ) : null}
      </div>
    </AuthCardShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090b] p-4 text-sm text-zinc-400">
          Yükleniyor...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
