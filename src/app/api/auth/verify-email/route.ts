import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { findValidAuthToken } from '@/lib/auth/auth-tokens';
import { createSlidingWindowRateLimiter, extractClientIp } from '@/lib/security/rate-limit';
import { verifyEmailSchema } from '@/lib/validators/schemas';

const verifyLimiter = createSlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 20,
});

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const limit = verifyLimiter.check(`verify:${clientIp}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla doğrulama denemesi yaptınız. Lütfen biraz sonra tekrar deneyin.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const body = await request.json();
    const parsed = verifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz doğrulama bağlantısı.' },
        { status: 400 },
      );
    }

    const tokenRecord = await findValidAuthToken(parsed.data.token, 'EMAIL_VERIFICATION');
    if (!tokenRecord) {
      return NextResponse.json(
        { error: 'Doğrulama bağlantısı geçersiz veya süresi dolmuş.' },
        { status: 400 },
      );
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { emailVerified: now },
      });

      await tx.authToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });

      await tx.authToken.deleteMany({
        where: {
          userId: tokenRecord.userId,
          type: 'EMAIL_VERIFICATION',
          id: { not: tokenRecord.id },
          usedAt: null,
        },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        message: 'E-posta adresiniz başarıyla doğrulandı. Artık giriş yapabilirsiniz.',
      },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Geçersiz JSON istek gövdesi.' }, { status: 400 });
    }
    console.error('E-posta doğrulama hatası:', err);
    return NextResponse.json(
      { error: 'E-posta doğrulanırken bir hata oluştu.' },
      { status: 500 },
    );
  }
}
