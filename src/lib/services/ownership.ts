import type { PrismaClient } from '@prisma/client';
import { ServiceError } from './inventory-service';

type OwnershipDb = Pick<
  PrismaClient,
  'printer' | 'project' | 'projectGroup' | 'spool' | 'supplyItem'
>;

export interface OwnedReferencesInput {
  printerId?: string | null;
  projectId?: string | null;
  projectGroupId?: string | null;
  spoolIds?: Array<string | null | undefined>;
  supplyItemIds?: Array<string | null | undefined>;
}

/**
 * Çapraz kiracı yabancı anahtar (Cross-Tenant FK IDOR) saldırılarını önler.
 * Gönderilen tüm ilişkili kayıt ID'lerinin oturumdaki kullanıcıya ait olduğunu doğrular.
 */
export async function assertOwnedReferences(
  db: OwnershipDb,
  userId: string,
  refs: OwnedReferencesInput,
): Promise<void> {
  if (refs.printerId) {
    const printer = await db.printer.findFirst({
      where: { id: refs.printerId, userId },
      select: { id: true },
    });
    if (!printer) {
      throw new ServiceError('Seçilen yazıcı bulunamadı.', 404);
    }
  }

  if (refs.projectId) {
    const project = await db.project.findFirst({
      where: { id: refs.projectId, userId },
      select: { id: true },
    });
    if (!project) {
      throw new ServiceError('Seçilen proje/parça bulunamadı.', 404);
    }
  }

  if (refs.projectGroupId) {
    const group = await db.projectGroup.findFirst({
      where: { id: refs.projectGroupId, userId },
      select: { id: true },
    });
    if (!group) {
      throw new ServiceError('Seçilen proje grubu bulunamadı.', 404);
    }
  }

  const uniqueSpoolIds = Array.from(
    new Set((refs.spoolIds ?? []).filter((id): id is string => Boolean(id))),
  );
  if (uniqueSpoolIds.length > 0) {
    const ownedSpools = await db.spool.findMany({
      where: { id: { in: uniqueSpoolIds }, userId },
      select: { id: true },
    });
    if (ownedSpools.length !== uniqueSpoolIds.length) {
      throw new ServiceError('Bağlı makara bulunamadı.', 404);
    }
  }

  const uniqueSupplyIds = Array.from(
    new Set((refs.supplyItemIds ?? []).filter((id): id is string => Boolean(id))),
  );
  if (uniqueSupplyIds.length > 0) {
    const ownedSupplies = await db.supplyItem.findMany({
      where: { id: { in: uniqueSupplyIds }, userId },
      select: { id: true },
    });
    if (ownedSupplies.length !== uniqueSupplyIds.length) {
      throw new ServiceError('Bağlı donanım (BOM) kalemi bulunamadı.', 404);
    }
  }
}
