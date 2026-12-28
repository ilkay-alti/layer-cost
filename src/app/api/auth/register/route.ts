import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { issueAuthToken } from '@/lib/auth/auth-tokens';
import { isEmailVerificationRequired } from '@/lib/auth/verification-policy';
import { getAppBaseUrl, sendVerificationEmail } from '@/lib/email/mailer';
import { createSlidingWindowRateLimiter, extractClientIp } from '@/lib/security/rate-limit';
import { registerSchema } from '@/lib/validators/schemas';

const registerLimiter = createSlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 10,
});

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const limit = registerLimiter.check(`register:${clientIp}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla kayıt denemesi yaptınız. Lütfen biraz sonra tekrar deneyin.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message ?? 'Geçersiz kayıt bilgileri.';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const verificationRequired = isEmailVerificationRequired();
    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (verificationRequired && !existing.emailVerified) {
        return NextResponse.json(
          {
            error:
              'Bu e-posta adresi zaten kayıtlı ancak henüz doğrulanmamış. Giriş ekranından yeni doğrulama bağlantısı isteyebilirsiniz.',
          },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: 'Bu e-posta adresi zaten kayıtlı.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        emailVerified: null,
        passwordHash,
        settings: {
          create: {},
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    const { rawToken } = await issueAuthToken(user.id, 'EMAIL_VERIFICATION');
    let emailSent = true;
    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.name ?? 'Kullanıcı',
        token: rawToken,
        baseUrl: getAppBaseUrl(request),
      });
    } catch (mailErr) {
      emailSent = false;
      console.error('Doğrulama e-postası gönderim hatası:', mailErr);
    }

    const message = verificationRequired
      ? emailSent
        ? 'Hesabınız oluşturuldu. Giriş yapabilmek için e-posta adresinize gönderilen doğrulama bağlantısına tıklayın.'
        : 'Hesabınız oluşturuldu ancak doğrulama e-postası şu an gönderilemedi. Lütfen biraz sonra tekrar gönderim deneyin.'
      : 'Hesabınız oluşturuldu. Hemen giriş yapabilirsiniz; e-posta doğrulamasını isteğe bağlı olarak daha sonra tamamlayabilirsiniz.';

    return NextResponse.json(
      {
        user,
        requiresEmailVerification: verificationRequired,
        emailSent,
        message,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Geçersiz JSON istek gövdesi.' }, { status: 400 });
    }
    console.error('Kayıt hatası:', err);
    return NextResponse.json(
      { error: 'Kayıt işlemi sırasında bir hata oluştu.' },
      { status: 500 },
    );
  }
}
