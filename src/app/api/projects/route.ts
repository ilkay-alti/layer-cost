import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { assertOwnedReferences } from '@/lib/services/ownership';
import { serializeProject } from '@/lib/services/serializers';
import { createProjectSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const projects = await prisma.project.findMany({
      where: { userId: authResult.userId },
      include: { filaments: true, bomItems: true, group: true },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json(projects.map(serializeProject));
  } catch (err) {
    return handleApiError(err, 'Projeler yüklenirken bir hata oluştu.');
  }
}

export async function POST(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz proje verisi.' },
        { status: 400 },
      );
    }

    const { filaments, bomItems, ...projectData } = parsed.data;

    await assertOwnedReferences(prisma, authResult.userId, {
      printerId: projectData.printerId,
      projectGroupId: projectData.groupId,
      spoolIds: filaments.map((f) => f.spoolId),
      supplyItemIds: bomItems.map((b) => b.supplyItemId),
    });

    const created = await prisma.project.create({
      data: {
        ...projectData,
        userId: authResult.userId,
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
        bomItems: {
          create: bomItems.map((b) => ({
            supplyItemId: b.supplyItemId ?? null,
            name: b.name,
            category: b.category,
            quantity: b.quantity,
            unitCost: b.unitCost,
          })),
        },
      },
      include: { filaments: true, bomItems: true, group: true },
    });

    return NextResponse.json(serializeProject(created), { status: 201 });
  } catch (err) {
    return handleApiError(err, 'Proje kaydedilirken bir hata oluştu.');
  }
}
