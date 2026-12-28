import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { authConfig } from './auth.config';
import { prisma } from './lib/prisma';
import { verifyPassword } from './lib/password';
import { isEmailVerificationRequired } from './lib/auth/verification-policy';
import { loginSchema } from './lib/validators/schemas';

// Kullanıcı bulunamadığında da sabit süreli scrypt çalıştırarak zamanlama tabanlı e-posta keşfini engeller
const DUMMY_PASSWORD_HASH = '00112233445566778899aabbccddeeff:' + '0'.repeat(128);

export class EmailNotVerifiedError extends CredentialsSignin {
  code = 'email_not_verified';
}

export async function authorizeCredentials(rawCredentials: unknown) {
  const parsed = loginSchema.safeParse(rawCredentials);
  if (!parsed.success) return null;

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) {
    await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
    return null;
  }

  // E-posta/doğrulama keşfini engellemek için önce şifre doğrulanır
  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) return null;

  if (isEmailVerificationRequired() && !user.emailVerified) {
    throw new EmailNotVerifiedError();
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  events: {
    async linkAccount({ user }) {
      if (user.id) {
        await prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: new Date() },
        });
      }
    },
  },
  providers: [
    ...authConfig.providers,
    Credentials({
      name: 'E-posta ve Şifre',
      credentials: {
        email: { label: 'E-posta', type: 'email' },
        password: { label: 'Şifre', type: 'password' },
      },
      authorize: authorizeCredentials,
    }),
  ],
});
