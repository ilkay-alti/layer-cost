import { PrismaClient } from '@prisma/client';

const SCHEMA_VERSION = '2026-12-28-project-groups-catalog';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchemaVersion: string | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

const existing = globalForPrisma.prisma;
const isStale =
  process.env.NODE_ENV !== 'production' &&
  existing !== undefined &&
  (globalForPrisma.prismaSchemaVersion !== SCHEMA_VERSION || !('projectGroup' in existing));

if (isStale && existing) {
  void existing.$disconnect().catch(() => {});
}

export const prisma = !existing || isStale ? createPrismaClient() : existing;

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaSchemaVersion = SCHEMA_VERSION;
}
