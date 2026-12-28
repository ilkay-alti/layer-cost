'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { AuthCardShell } from '@/components/auth/auth-card-shell';
import { Button, Input, Label } from '@/components/ui/primitives';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setError(data.error ?? 'İstek gönderilemedi.');
        return;
      }
      setSubmittedMessage(
        data.message ??
          'Eğer bu e-posta adresi sistemimizde kayıtlıysa, şifre sıfırlama bağlantısı gönderildi.',
      );
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Şifremi Unuttum"
      subtitle="Kayıtlı e-posta adresinizi girin, size güvenli şifre sıfırlama bağlantısı gönderelim."
      footer={
        <Link href="/login" className="font-medium text-amber-400 hover:underline">
          Giriş Sayfasına Dön
        </Link>
      }
    >
      {submittedMessage ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
            <MailCheck className="h-9 w-9 text-emerald-400" />
            <p className="text-sm text-emerald-200">{submittedMessage}</p>
            <p className="text-xs text-zinc-400">
              Bağlantı 60 dakika geçerlidir. Spam / gereksiz klasörünü kontrol etmeyi unutmayın.
            </p>
          </div>
          <Link href="/login" className="block">
            <Button variant="primary" className="w-full">
              Giriş Sayfasına Git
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

          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">E-posta</Label>
            <Input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@atolye.com"
            />
          </div>

          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Gönderiliyor...' : 'Sıfırlama Bağlantısı Gönder'}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}
