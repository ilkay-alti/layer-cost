import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { createPrismaProductionAdapter } from '@/lib/services/prisma-production-adapter';
import { transitionPrintJob } from '@/lib/services/production-partner-service';
import { serializeJob } from '@/lib/services/serializers';
import { transitionPrintJobSchema } from '@/lib/validators/schemas';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = transitionPrintJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz baskı durum geçişi.' },
        { status: 400 },
      );
    }

    const updatedJob = await prisma.$transaction(async (tx) => {
      const db = createPrismaProductionAdapter(tx);
      await transitionPrintJob(db, authResult.userId, id, parsed.data);
      const fullJob = await tx.printJob.findUniqueOrThrow({
        where: { id },
        include: { spoolUsages: true },
      });
      return serializeJob(fullJob);
    });

    return NextResponse.json(updatedJob);
  } catch (err) {
    return handleApiError(err, 'Baskı durumu güncellenirken bir hata oluştu.');
  }
}
