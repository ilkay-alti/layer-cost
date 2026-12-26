import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { createPrintJobWithDeduction } from '@/lib/services/inventory-service';
import { assertOwnedReferences } from '@/lib/services/ownership';
import { createPrismaInventoryAdapter } from '@/lib/services/prisma-inventory-adapter';
import { serializeJob } from '@/lib/services/serializers';
import { createPrintJobSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const jobs = await prisma.printJob.findMany({
      where: { userId: authResult.userId },
      include: { spoolUsages: true },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(jobs.map(serializeJob));
  } catch (err) {
    return handleApiError(err, 'Baskı kayıtları yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createPrintJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz baskı kaydı verisi.' },
        { status: 400 },
      );
    }

    const createdJob = await prisma.$transaction(async (tx) => {
      await assertOwnedReferences(tx, authResult.userId, {
        projectId: parsed.data.projectId,
        printerId: parsed.data.printerId,
        spoolIds: parsed.data.filaments.map((f) => f.spoolId),
      });
      const db = createPrismaInventoryAdapter(tx);
      const serviceJob = await createPrintJobWithDeduction(db, authResult.userId, parsed.data);
      const fullJob = await tx.printJob.findUniqueOrThrow({
        where: { id: serviceJob.id },
        include: { spoolUsages: true },
      });
      return serializeJob(fullJob);
    });

    return NextResponse.json(createdJob, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Baskı kaydı oluşturulurken bir hata oluştu.');
  }
}
