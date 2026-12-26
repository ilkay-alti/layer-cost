import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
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

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Bu e-posta adresi zaten kayıtlı.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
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

    return NextResponse.json({ user }, { status: 201 });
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
