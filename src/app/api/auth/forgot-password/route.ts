import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { issueAuthToken } from '@/lib/auth/auth-tokens';
import { getAppBaseUrl, sendPasswordResetEmail } from '@/lib/email/mailer';
import { createSlidingWindowRateLimiter, extractClientIp } from '@/lib/security/rate-limit';
import { forgotPasswordSchema } from '@/lib/validators/schemas';

const ipLimiter = createSlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 5,
});

const emailCooldownLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 1,
});

const GENERIC_MESSAGE =
  'Eğer bu e-posta adresi sistemimizde kayıtlıysa, şifre sıfırlama bağlantısı gönderildi.';

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const ipLimit = ipLimiter.check(`forgot-ip:${clientIp}`);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla istek gönderdiniz. Lütfen biraz sonra tekrar deneyin.' },
      {
        status: 429,
        headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) },
      },
    );
  }

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçerli bir e-posta adresi girin.' },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const emailLimit = emailCooldownLimiter.check(`forgot-email:${email}`);
    if (!emailLimit.allowed) {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE }, { status: 200 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const { rawToken } = await issueAuthToken(user.id, 'PASSWORD_RESET');
      try {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name ?? 'Kullanıcı',
          token: rawToken,
          baseUrl: getAppBaseUrl(request),
        });
      } catch (mailErr) {
        console.error('Şifre sıfırlama e-postası gönderim hatası:', mailErr);
      }
    }

    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE }, { status: 200 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Geçersiz JSON istek gövdesi.' }, { status: 400 });
    }
    console.error('Şifre sıfırlama talebi hatası:', err);
    return NextResponse.json(
      { error: 'Şifre sıfırlama talebi işlenirken bir hata oluştu.' },
      { status: 500 },
    );
  }
}
