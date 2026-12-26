import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { ServiceError } from '@/lib/services/inventory-service';

export async function requireUserId(): Promise<
  { userId: string; error?: never } | { userId?: never; error: NextResponse }
> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return {
      error: NextResponse.json({ error: 'Bu işlem için giriş yapmalısınız.' }, { status: 401 }),
    };
  }
  return { userId };
}

export function handleApiError(err: unknown, fallbackMessage: string): NextResponse {
  if (err instanceof ServiceError) {
    return NextResponse.json({ error: err.message }, { status: err.statusCode });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json({ error: 'Geçersiz JSON istek gövdesi.' }, { status: 400 });
  }
  console.error(fallbackMessage, err);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
