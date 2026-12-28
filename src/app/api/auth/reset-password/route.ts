import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { findValidAuthToken } from '@/lib/auth/auth-tokens';
import { createSlidingWindowRateLimiter, extractClientIp } from '@/lib/security/rate-limit';
import { resetPasswordSchema } from '@/lib/validators/schemas';

const resetLimiter = createSlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 10,
});

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const limit = resetLimiter.check(`reset:${clientIp}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla sıfırlama denemesi yaptınız. Lütfen biraz sonra tekrar deneyin.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz şifre sıfırlama isteği.' },
        { status: 400 },
      );
    }

    const tokenRecord = await findValidAuthToken(parsed.data.token, 'PASSWORD_RESET');
    if (!tokenRecord) {
      return NextResponse.json(
        { error: 'Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.' },
        { status: 400 },
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          passwordHash,
          ...(tokenRecord.user.emailVerified ? {} : { emailVerified: now }),
        },
      });

      await tx.authToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });

      await tx.authToken.deleteMany({
        where: {
          userId: tokenRecord.userId,
          type: 'PASSWORD_RESET',
          id: { not: tokenRecord.id },
          usedAt: null,
        },
      });

      await tx.session.deleteMany({
        where: { userId: tokenRecord.userId },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        message: 'Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz.',
      },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Geçersiz JSON istek gövdesi.' }, { status: 400 });
    }
    console.error('Şifre sıfırlama hatası:', err);
    return NextResponse.json(
      { error: 'Şifre güncellenirken bir hata oluştu.' },
      { status: 500 },
    );
  }
}
