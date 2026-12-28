import { createHash, randomBytes } from 'node:crypto';
import type { AuthTokenType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export function generateRawAuthToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashAuthToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function getTokenTtlMs(type: AuthTokenType): number {
  return type === 'EMAIL_VERIFICATION' ? EMAIL_VERIFICATION_TTL_MS : PASSWORD_RESET_TTL_MS;
}

export async function issueAuthToken(
  userId: string,
  type: AuthTokenType,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateRawAuthToken();
  const tokenHash = hashAuthToken(rawToken);
  const expiresAt = new Date(Date.now() + getTokenTtlMs(type));

  await prisma.$transaction(async (tx) => {
    await tx.authToken.deleteMany({
      where: {
        userId,
        type,
        usedAt: null,
      },
    });

    await tx.authToken.create({
      data: {
        userId,
        type,
        tokenHash,
        expiresAt,
      },
    });
  });

  return { rawToken, expiresAt };
}

export async function findValidAuthToken(rawToken: string, type: AuthTokenType) {
  const trimmed = rawToken.trim();
  if (!trimmed || trimmed.length < 16) return null;

  const tokenHash = hashAuthToken(trimmed);
  const record = await prisma.authToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          emailVerified: true,
        },
      },
    },
  });

  if (!record) return null;
  if (record.type !== type) return null;
  if (record.usedAt !== null) return null;
  if (record.expiresAt.getTime() <= Date.now()) return null;

  return record;
}

export { sanitizeCallbackUrl } from './callback-url';
