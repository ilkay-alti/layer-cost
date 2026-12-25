import { describe, expect, it } from 'vitest';
import {
  adjustSpoolStock,
  assignSpoolToAmsSlot,
  createPrintJobWithDeduction,
  revertPrintJobDeduction,
  ServiceError,
  type InventoryDbClient,
} from './inventory-service';

interface FakeSpool {
  id: string;
  userId: string;
  qrToken: string;
  name: string;
  initialWeightGrams: number;
  remainingGrams: number;
  tareWeightGrams: number | null;
  lowStockThresholdGrams: number | null;
  status: 'ACTIVE' | 'LOW' | 'EMPTY' | 'ARCHIVED';
}

interface FakeTx {
  id: string;
  userId: string;
  spoolId: string;
  printJobId: string | null;
  reversedTransactionId: string | null;
  type: string;
  deltaGrams: number;
  balanceAfterGrams: number;
  note: string | null;
}

interface FakeJob {
  id: string;
  userId: string;
  title: string;
  status: string;
  totalDeductedGrams: number;
  stockDeducted: boolean;
  revertedAt: Date | null;
}

interface FakeSlot {
  id: string;
  printerUserId: string;
  spoolId: string | null;
}

function createFakeDb() {
  let seq = 1;
  const spools: FakeSpool[] = [
    {
      id: 'sp-a',
      userId: 'user-a',
      qrToken: 'qr-a',
      name: 'Kullanıcı A PLA',
      initialWeightGrams: 1000,
      remainingGrams: 50,
      tareWeightGrams: 200,
      lowStockThresholdGrams: null,
      status: 'LOW',
    },
    {
      id: 'sp-b',
      userId: 'user-b',
      qrToken: 'qr-b',
      name: 'Kullanıcı B PLA',
      initialWeightGrams: 1000,
      remainingGrams: 800,
      tareWeightGrams: 200,
      lowStockThresholdGrams: null,
      status: 'ACTIVE',
    },
  ];
  const slots: FakeSlot[] = [
    { id: 'slot-1', printerUserId: 'user-a', spoolId: 'sp-a' },
    { id: 'slot-2', printerUserId: 'user-a', spoolId: null },
    { id: 'slot-b', printerUserId: 'user-b', spoolId: null },
  ];
  const transactions: FakeTx[] = [];
  const jobs: FakeJob[] = [];

  const db: InventoryDbClient = {
    async getLowStockThreshold() {
      return 150;
    },
    async findSpoolById(id) {
      return spools.find((s) => s.id === id) ?? null;
    },
    async findSpoolByQr(qrToken) {
      return spools.find((s) => s.qrToken === qrToken) ?? null;
    },
    async updateSpool(id, data) {
      const target = spools.find((s) => s.id === id)!;
      Object.assign(target, data);
      return { ...target };
    },
    async createSpoolTransaction(data) {
      if (
        data.reversedTransactionId &&
        transactions.some((t) => t.reversedTransactionId === data.reversedTransactionId)
      ) {
        throw new Error('UNIQUE constraint failed: reversedTransactionId');
      }
      const created: FakeTx = {
        id: `tx-${seq++}`,
        userId: data.userId,
        spoolId: data.spoolId,
        printJobId: data.printJobId ?? null,
        reversedTransactionId: data.reversedTransactionId ?? null,
        type: data.type,
        deltaGrams: data.deltaGrams,
        balanceAfterGrams: data.balanceAfterGrams,
        note: data.note ?? null,
      };
      transactions.push(created);
      return { ...created };
    },
    async findSlotById(slotId) {
      return slots.find((s) => s.id === slotId) ?? null;
    },
    async clearSpoolFromAllSlots(spoolId) {
      for (const slot of slots) {
        if (slot.spoolId === spoolId) slot.spoolId = null;
      }
    },
    async setSlotSpool(slotId, spoolId) {
      const target = slots.find((s) => s.id === slotId)!;
      target.spoolId = spoolId;
    },
    async createPrintJob(data) {
      const job: FakeJob = {
        id: `job-${seq++}`,
        userId: data.userId,
        title: data.title,
        status: data.status,
        totalDeductedGrams: data.totalDeductedGrams,
        stockDeducted: data.stockDeducted,
        revertedAt: null,
      };
      jobs.push(job);
      return { ...job };
    },
    async findPrintJobById(jobId) {
      return jobs.find((j) => j.id === jobId) ?? null;
    },
    async findDeductionTransactionsForJob(jobId) {
      return transactions
        .filter((t) => t.printJobId === jobId && t.type === 'PRINT_DEDUCTION')
        .map((t) => ({ ...t }));
    },
    async markPrintJobReverted(jobId, revertedAt) {
      const target = jobs.find((j) => j.id === jobId)!;
      target.revertedAt = revertedAt;
      return { ...target };
    },
  };

  return { db, spools, slots, transactions, jobs };
}

describe('inventory-service (IDOR, atomik düşüm ve muhasebe kuralları)', () => {
  it('farklı kullanıcının makarasına ve AMS slotuna erişimi engeller (IDOR)', async () => {
    const { db } = createFakeDb();

    await expect(
      adjustSpoolStock(db, 'user-b', 'sp-a', { mode: 'DELTA', deltaGrams: -10 }),
    ).rejects.toThrow(ServiceError);

    await expect(assignSpoolToAmsSlot(db, 'user-b', 'slot-2', 'sp-b')).rejects.toThrow(
      ServiceError,
    );

    await expect(assignSpoolToAmsSlot(db, 'user-a', 'slot-2', 'sp-b')).rejects.toThrow(
      ServiceError,
    );
  });

  it('makara yeni slota takıldığında önceki slottan otomatik çıkarılır', async () => {
    const { db, slots } = createFakeDb();
    await assignSpoolToAmsSlot(db, 'user-a', 'slot-2', 'sp-a');

    expect(slots.find((s) => s.id === 'slot-1')?.spoolId).toBeNull();
    expect(slots.find((s) => s.id === 'slot-2')?.spoolId).toBe('sp-a');
  });

  it('stok yetersizliğinde sıfıra kırpar, iade gerçek delta kadar geri yükler ve çift iadeyi reddeder', async () => {
    const { db, spools } = createFakeDb();
    const job = await createPrintJobWithDeduction(db, 'user-a', {
      title: 'Sınır Testi',
      status: 'COMPLETED',
      quantity: 1,
      actualPrintTimeSeconds: 3600,
      realizedCogs: 100,
      filaments: [
        {
          spoolId: 'sp-a',
          spoolNameSnapshot: 'Kullanıcı A PLA',
          plannedGrams: 120,
          unitCostPerGram: 0.6,
        },
      ],
    });

    expect(job.totalDeductedGrams).toBe(50);
    expect(spools.find((s) => s.id === 'sp-a')?.remainingGrams).toBe(0);
    expect(spools.find((s) => s.id === 'sp-a')?.status).toBe('EMPTY');

    await expect(revertPrintJobDeduction(db, 'user-b', job.id)).rejects.toThrow(ServiceError);

    await revertPrintJobDeduction(db, 'user-a', job.id);
    expect(spools.find((s) => s.id === 'sp-a')?.remainingGrams).toBe(50);
    expect(spools.find((s) => s.id === 'sp-a')?.status).toBe('LOW');

    await expect(revertPrintJobDeduction(db, 'user-a', job.id)).rejects.toThrow(/geri alındı/i);
  });
});
