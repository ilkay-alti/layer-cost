import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockPrisma, mockRequireUserId } = vi.hoisted(() => ({
  mockPrisma: {
    projectGroup: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
  mockRequireUserId: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({ prisma: mockPrisma }));
vi.mock('@/lib/api-helpers', () => ({
  requireUserId: () => mockRequireUserId(),
  handleApiError: (err: unknown, fallback: string) =>
    Response.json({ error: err instanceof Error ? err.message : fallback }, { status: 500 }),
}));

import { GET, POST } from './route';
import { DELETE, PATCH } from './[id]/route';

const now = new Date('2026-12-28T10:00:00.000Z');

describe('/api/project-groups', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireUserId.mockResolvedValue({ userId: 'user-1', error: null });
  });

  it('GET kullanıcının gruplarını proje sayılarıyla döndürür', async () => {
    mockPrisma.projectGroup.findMany.mockResolvedValue([
      {
        id: 'grp-1',
        userId: 'user-1',
        name: 'Kahve Seti',
        slug: 'kahve-seti',
        description: null,
        colorHex: '#F59E0B',
        sortOrder: 0,
        createdAt: now,
        updatedAt: now,
        _count: { projects: 3 },
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveLength(1);
    expect(data[0].slug).toBe('kahve-seti');
    expect(data[0].projectCount).toBe(3);
  });

  it('POST Türkçe slug üretir ve aynı isimde çakışırsa 409 döner', async () => {
    mockPrisma.projectGroup.findFirst.mockResolvedValueOnce(null);
    mockPrisma.projectGroup.findUnique.mockResolvedValueOnce(null);
    mockPrisma.projectGroup.create.mockResolvedValueOnce({
      id: 'grp-2',
      userId: 'user-1',
      name: 'Çay & Kahve Seti',
      slug: 'cay-kahve-seti',
      description: 'Özel seri',
      colorHex: '#10B981',
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      _count: { projects: 0 },
    });

    const okRes = await POST(
      new Request('http://localhost/api/project-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Çay & Kahve Seti',
          colorHex: '#10b981',
          description: 'Özel seri',
        }),
      }),
    );
    expect(okRes.status).toBe(201);
    expect((await okRes.json()).slug).toBe('cay-kahve-seti');

    mockPrisma.projectGroup.findFirst.mockResolvedValueOnce({ id: 'grp-2' });
    const dupRes = await POST(
      new Request('http://localhost/api/project-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Çay & Kahve Seti' }),
      }),
    );
    expect(dupRes.status).toBe(409);
  });

  it('PATCH ve DELETE başka kullanıcının grubuna erişimi 404 ile engeller (IDOR)', async () => {
    mockPrisma.projectGroup.findFirst.mockResolvedValue(null);

    const patchRes = await PATCH(
      new Request('http://localhost/api/project-groups/other', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Yeni İsim' }),
      }),
      { params: Promise.resolve({ id: 'other' }) },
    );
    expect(patchRes.status).toBe(404);

    const delRes = await DELETE(new Request('http://localhost/api/project-groups/other'), {
      params: Promise.resolve({ id: 'other' }),
    });
    expect(delRes.status).toBe(404);
    expect(mockPrisma.projectGroup.delete).not.toHaveBeenCalled();
  });
});
