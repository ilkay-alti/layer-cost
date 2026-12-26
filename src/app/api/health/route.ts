import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const hasDbUrl = Boolean(process.env.DATABASE_URL?.trim());
  return NextResponse.json(
    {
      status: 'ok',
      service: 'layercost',
      database: hasDbUrl ? 'configured' : 'not_configured',
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
