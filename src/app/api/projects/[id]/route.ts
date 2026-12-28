import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { assertOwnedReferences } from '@/lib/services/ownership';
import { serializeProject } from '@/lib/services/serializers';
import { updateProjectSchema } from '@/lib/validators/schemas';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const project = await prisma.project.findFirst({
      where: { id, userId: authResult.userId },
      include: { filaments: true, bomItems: true, group: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'Proje bulunamadı.' }, { status: 404 });
    }
    return NextResponse.json(serializeProject(project));
  } catch (err) {
    return handleApiError(err, 'Proje yüklenirken bir hata oluştu.');
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz proje güncelleme verisi.' },
        { status: 400 },
      );
    }

    const existing = await prisma.project.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Proje bulunamadı.' }, { status: 404 });
    }

    const { filaments, bomItems, ...fields } = parsed.data;

    await assertOwnedReferences(prisma, authResult.userId, {
      printerId: fields.printerId,
      projectGroupId: fields.groupId,
      spoolIds: filaments?.map((f) => f.spoolId),
      supplyItemIds: bomItems?.map((b) => b.supplyItemId),
    });

    const updated = await prisma.$transaction(async (tx) => {
      if (filaments) {
        await tx.projectFilament.deleteMany({ where: { projectId: id } });
      }
      if (bomItems) {
        await tx.projectBomItem.deleteMany({ where: { projectId: id } });
      }

      return tx.project.update({
        where: { id },
        data: {
          ...fields,
          ...(filaments
            ? {
                filaments: {
                  create: filaments.map((f) => ({
                    spoolId: f.spoolId ?? null,
                    slotIndex: f.slotIndex,
                    material: f.material,
                    colorHex: f.colorHex,
                    modelGrams: f.modelGrams,
                    flushGrams: f.flushGrams,
                    fallbackPricePerKg: f.fallbackPricePerKg,
                  })),
                },
              }
            : {}),
          ...(bomItems
            ? {
                bomItems: {
                  create: bomItems.map((b) => ({
                    supplyItemId: b.supplyItemId ?? null,
                    name: b.name,
                    category: b.category,
                    quantity: b.quantity,
                    unitCost: b.unitCost,
                  })),
                },
              }
            : {}),
        },
        include: { filaments: true, bomItems: true, group: true },
      });
    });

    return NextResponse.json(serializeProject(updated));
  } catch (err) {
    return handleApiError(err, 'Proje güncellenirken bir hata oluştu.');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;
  const { id } = await context.params;

  try {
    const existing = await prisma.project.findFirst({
      where: { id, userId: authResult.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Proje bulunamadı.' }, { status: 404 });
    }
    await prisma.project.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err, 'Proje silinirken bir hata oluştu.');
  }
}
