'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MailCheck, RefreshCw } from 'lucide-react';
import { AuthCardShell, PasswordField } from '@/components/auth/auth-card-shell';
import { Button, Input, Label } from '@/components/ui/primitives';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(true);
  const [cooldown, setCooldown] = useState(0);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Girdiğiniz şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await response.json()) as {
        error?: string;
        requiresEmailVerification?: boolean;
        emailSent?: boolean;
        message?: string;
      };
      if (!response.ok) {
        setError(data.error ?? 'Kayıt oluşturulamadı.');
        return;
      }

      if (data.requiresEmailVerification) {
        setRegisteredEmail(email.trim().toLowerCase());
        setEmailSent(data.emailSent !== false);
        setCooldown(data.emailSent === false ? 0 : 60);
        return;
      }

      router.push('/login?registered=1');
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!registeredEmail || cooldown > 0) return;
    setResending(true);
    setResendInfo(null);
    setError(null);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: registeredEmail }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Doğrulama bağlantısı gönderilemedi.');
        return;
      }
      setResendInfo(data.message ?? 'Yeni doğrulama bağlantısı gönderildi.');
      setCooldown(60);
    } catch {
      setError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setResending(false);
    }
  };

  if (registeredEmail) {
    return (
      <AuthCardShell
        title="E-postanızı Doğrulayın"
        subtitle="Hesabınızı aktifleştirmek için son bir adım kaldı."
        footer={
          <Link href="/login" className="font-medium text-amber-400 hover:underline">
            Giriş Sayfasına Dön
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
            <MailCheck className="h-10 w-10 text-emerald-400" />
            <p className="text-sm text-zinc-100">
              {emailSent ? (
                <>
                  <strong className="font-semibold text-amber-300">{registeredEmail}</strong>{' '}
                  adresine bir doğrulama bağlantısı gönderdik.
                </>
              ) : (
                <>
                  Hesabınız oluşturuldu ancak doğrulama e-postası şu an gönderilemedi. Aşağıdan
                  tekrar gönderebilirsiniz.
                </>
              )}
            </p>
            <p className="text-xs text-zinc-400">
              Bağlantıya tıkladıktan sonra hesabınızla giriş yapabilirsiniz. Gelen kutunuzda
              göremiyorsanız spam / gereksiz klasörünü kontrol edin.
            </p>
          </div>

          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : null}

          {resendInfo ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              {resendInfo}
            </div>
          ) : null}

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => void handleResend()}
            disabled={resending || cooldown > 0}
          >
            <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
            {cooldown > 0
              ? `Tekrar Gönder (${cooldown}s)`
              : resending
                ? 'Gönderiliyor...'
                : 'Doğrulama E-postasını Tekrar Gönder'}
          </Button>

          <Link href="/login" className="block">
            <Button variant="primary" className="w-full">
              Giriş Sayfasına Git
            </Button>
          </Link>
        </div>
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Hesap Oluştur"
      subtitle="Atölye verilerinizi güvenle bulutta yönetmek için ücretsiz hesap açın."
      footer={
        <>
          Zaten hesabınız var mı?{' '}
          <Link href="/login" className="font-medium text-amber-400 hover:underline">
            Giriş Yap
          </Link>
        </>
      }
    >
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
            minLength={2}
            autoComplete="name"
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
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@atolye.com"
          />
        </div>

        <PasswordField
          id="password"
          label="Şifre"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={setPassword}
          placeholder="En az 8 karakter, harf ve rakam"
          showStrength
        />

        <PasswordField
          id="confirmPassword"
          label="Şifre Tekrarı"
          autoComplete="new-password"
          minLength={8}
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Şifrenizi tekrar girin"
        />

        <Button type="submit" variant="primary" className="w-full" disabled={loading}>
          {loading ? 'Hesap oluşturuluyor...' : 'Kayıt Ol'}
        </Button>
      </form>
    </AuthCardShell>
  );
}
