import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, requireUserId } from '@/lib/api-helpers';
import { serializeSettings } from '@/lib/services/serializers';
import { updateSettingsSchema } from '@/lib/validators/schemas';

export async function GET() {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId: authResult.userId },
      update: {},
      create: { userId: authResult.userId },
    });
    return NextResponse.json(serializeSettings(settings));
  } catch (err) {
    return handleApiError(err, 'Ayarlar yüklenirken bir hata oluştu.');
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireUserId();
  if (authResult.error) return authResult.error;

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Geçersiz ayar verisi.' },
        { status: 400 },
      );
    }

    const updated = await prisma.userSettings.upsert({
      where: { userId: authResult.userId },
      update: parsed.data,
      create: { userId: authResult.userId, ...parsed.data },
    });

    return NextResponse.json(serializeSettings(updated));
  } catch (err) {
    return handleApiError(err, 'Ayarlar güncellenirken bir hata oluştu.');
  }
}
