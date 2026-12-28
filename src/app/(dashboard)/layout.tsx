import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/layout/dashboard-shell';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  let emailVerified: boolean | undefined;
  if (session?.user?.id) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { emailVerified: true },
      });
      if (dbUser) {
        emailVerified = Boolean(dbUser.emailVerified);
      }
    } catch {
      emailVerified = undefined;
    }
  }

  const user = session?.user
    ? {
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        emailVerified,
      }
    : undefined;

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
