import { afterEach, describe, expect, it, vi } from 'vitest';

const { authMock, prismaMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  prismaMock: {
    userSettings: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    spool: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    spoolTransaction: {
      create: vi.fn(),
    },
    printer: {
      findMany: vi.fn(),
    },
    printJob: {
      findMany: vi.fn(),
    },
    project: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    salesPartner: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    partnerDelivery: {
      findMany: vi.fn(),
    },
    partnerSale: {
      findMany: vi.fn(),
    },
    partnerPayment: {
      findMany: vi.fn(),
    },
    supplyItem: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('@/auth', () => ({
  auth: () => authMock(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: prismaMock,
}));

import { GET as getDashboard } from './dashboard/route';
import { GET as getFinance } from './finance/route';
import { GET as getDeliveries } from './deliveries/route';
import { GET as getSettings, PATCH as patchSettings } from './settings/route';
import { GET as getSpools, POST as postSpool } from './spools/route';
import { GET as getProjects, POST as postProject } from './projects/route';
import { GET as getJobs, POST as postJob } from './jobs/route';
import { GET as getPartners, POST as postPartner } from './partners/route';

function makeJsonReq(url: string, method: string, body: unknown) {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Çekirdek API Route Handler Sözleşmeleri (Auth 401, Zod 400, XSS ve Serileştirme)', () => {
  afterEach(() => {
    authMock.mockReset();
    vi.clearAllMocks();
  });

  it('oturumsuz tüm korumalı endpoint çağrıları 401 döner ve veritabanına dokunmaz', async () => {
    authMock.mockResolvedValue(null);

    const responses = await Promise.all([
      getDashboard(),
      getFinance(),
      getDeliveries(),
      getSettings(),
      getSpools(),
      getProjects(),
      getJobs(),
      getPartners(),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
    }
    expect(prismaMock.spool.findMany).not.toHaveBeenCalled();
    expect(prismaMock.project.findMany).not.toHaveBeenCalled();
  });

  it('POST/PATCH isteklerinde geçersiz Zod verisini ve SVG XSS önizlemesini 400 ile engeller', async () => {
    authMock.mockResolvedValue({ user: { id: 'u-1' } });

    // Geçersiz para birimi
    const badSettings = await patchSettings(
      makeJsonReq('http://localhost/api/settings', 'PATCH', { currency: 'BTC' }),
    );
    expect(badSettings.status).toBe(400);

    // Geçersiz HEX kodu
    const badSpool = await postSpool(
      makeJsonReq('http://localhost/api/spools', 'POST', {
        brand: 'Test',
        name: 'Kötü HEX',
        material: 'PLA',
        colorHex: 'not-a-hex',
        initialWeightGrams: 1000,
        remainingGrams: 500,
        purchasePrice: 500,
      }),
    );
    expect(badSpool.status).toBe(400);

    // SVG XSS thumbnail reddi
    const xssProject = await postProject(
      makeJsonReq('http://localhost/api/projects', 'POST', {
        name: 'XSS Deneme',
        sourceFileType: 'THREE_MF',
        selectedPlateIndex: 1,
        plateCount: 1,
        thumbnailDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
        printTimeSeconds: 1800,
        totalWeightGrams: 50,
        flushWeightGrams: 0,
        failureRatePct: 10,
        laborMinutes: 5,
        hourlyLaborRate: 250,
        electricityRatePerKwh: 3.5,
        targetProfitMarginPct: 40,
        marketplaceFeePct: 15,
        vatPct: 20,
        marketplaceFeeOnGross: true,
        calculatedCogs: 100,
        suggestedRetailPrice: 250,
        estimatedNetProfit: 80,
        filaments: [],
        bomItems: [],
      }),
    );
    expect(xssProject.status).toBe(400);

    // FAILED baskı failureCompletionPct olmadan 400 dönmeli
    const badJob = await postJob(
      makeJsonReq('http://localhost/api/jobs', 'POST', {
        title: 'Hatalı ama yüzdesiz',
        status: 'FAILED',
        quantity: 1,
        actualPrintTimeSeconds: 600,
        realizedCogs: 50,
        filaments: [],
      }),
    );
    expect(badJob.status).toBe(400);

    // Geçersiz satış noktası
    const badPartner = await postPartner(
      makeJsonReq('http://localhost/api/partners', 'POST', {
        name: '',
        type: 'INVALID',
        defaultCommissionPct: 20,
      }),
    );
    expect(badPartner.status).toBe(400);
  });

  it('GET /api/dashboard ve GET /api/finance tek sorgu grubunda varsayılan ayarlarla 200 döner', async () => {
    authMock.mockResolvedValue({ user: { id: 'u-1' } });
    prismaMock.userSettings.findUnique.mockResolvedValue(null);
    prismaMock.spool.findMany.mockResolvedValue([]);
    prismaMock.printer.findMany.mockResolvedValue([]);
    prismaMock.printJob.findMany.mockResolvedValue([]);
    prismaMock.project.findMany.mockResolvedValue([]);
    prismaMock.salesPartner.findMany.mockResolvedValue([]);
    prismaMock.partnerDelivery.findMany.mockResolvedValue([]);
    prismaMock.partnerSale.findMany.mockResolvedValue([]);
    prismaMock.partnerPayment.findMany.mockResolvedValue([]);
    prismaMock.supplyItem.findMany.mockResolvedValue([]);

    const dashRes = await getDashboard();
    expect(dashRes.status).toBe(200);
    const dashBody = (await dashRes.json()) as {
      settings: { currency: string };
      supplies: unknown[];
    };
    expect(dashBody.settings.currency).toBe('TRY');
    expect(dashBody.supplies).toEqual([]);

    const finRes = await getFinance();
    expect(finRes.status).toBe(200);
    const finBody = (await finRes.json()) as {
      settings: { currency: string };
      partnerSales: unknown[];
    };
    expect(finBody.settings.currency).toBe('TRY');
    expect(finBody.partnerSales).toEqual([]);
  });

  it('POST /api/spools düşük stoklu makarada LOW durumunu otomatik hesaplar ve INITIAL hareketi yazar', async () => {
    authMock.mockResolvedValue({ user: { id: 'u-1' } });
    const now = new Date('2026-06-15T12:00:00.000Z');

    prismaMock.$transaction.mockImplementationOnce(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );
    prismaMock.userSettings.findUnique.mockResolvedValueOnce({ lowStockThresholdGrams: 150 });
    prismaMock.spool.create.mockImplementationOnce(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'sp-created',
        qrToken: 'LC-NEW',
        diameterMm: 1.75,
        tareWeightGrams: null,
        subtype: null,
        colorName: null,
        lowStockThresholdGrams: null,
        notes: null,
        createdAt: now,
        updatedAt: now,
        ...data,
      }),
    );
    prismaMock.spoolTransaction.create.mockResolvedValueOnce({ id: 'tx-init' });

    const res = await postSpool(
      makeJsonReq('http://localhost/api/spools', 'POST', {
        brand: 'Porima',
        name: 'Az Kalan Turuncu',
        material: 'PLA',
        colorHex: '#f97316',
        initialWeightGrams: 1000,
        remainingGrams: 120,
        purchasePrice: 650,
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as { status: string; colorHex: string };
    expect(body.status).toBe('LOW');
    expect(body.colorHex).toBe('#F97316');
    expect(prismaMock.spoolTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'INITIAL', deltaGrams: 120 }),
      }),
    );
  });

  it('POST /api/partners geçerli satış noktasını 201 ve boş cari özetiyle oluşturur', async () => {
    authMock.mockResolvedValue({ user: { id: 'u-1' } });
    const now = new Date('2026-06-15T12:00:00.000Z');
    prismaMock.salesPartner.create.mockResolvedValueOnce({
      id: 'part-9',
      userId: 'u-1',
      name: 'Kadıköy Kafe',
      type: 'CONSIGNMENT',
      contactName: 'Ece',
      phone: null,
      location: 'İstanbul',
      defaultCommissionPct: 20,
      notes: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deliveries: [],
      sales: [],
      payments: [],
      stocks: [],
    });

    const res = await postPartner(
      makeJsonReq('http://localhost/api/partners', 'POST', {
        name: 'Kadıköy Kafe',
        type: 'CONSIGNMENT',
        contactName: 'Ece',
        location: 'İstanbul',
        defaultCommissionPct: 20,
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; summary: { pendingReceivable: number } };
    expect(body.id).toBe('part-9');
    expect(body.summary.pendingReceivable).toBe(0);
  });
});
