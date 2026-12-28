import { describe, expect, it, vi } from 'vitest';
import { createInMemoryRepository } from '@/test/in-memory-repo';
import { createCachedRepository } from './cached-repo';

describe('CachedWorkspaceRepository (Önbellek, In-Flight Dedup ve Mutasyon İptali)', () => {
  it('TTL içindeki tekrarlı okumaları önbellekten döner, TTL dolunca tazeler', async () => {
    window.localStorage.clear();
    let clock = 1_000;
    const base = createInMemoryRepository();
    const listSpoolsSpy = vi.spyOn(base, 'listSpools');
    const cached = createCachedRepository(base, { ttlMs: 10_000, now: () => clock });

    const first = await cached.listSpools();
    const second = await cached.listSpools();
    expect(listSpoolsSpy).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);

    // TTL geçince yeni sorgu atmalı
    clock += 11_000;
    await cached.listSpools();
    expect(listSpoolsSpy).toHaveBeenCalledTimes(2);
  });

  it('eşzamanlı (in-flight) okumaları tek isteğe indirger ve hataları önbelleklemez', async () => {
    window.localStorage.clear();
    const base = createInMemoryRepository();
    let calls = 0;
    let resolvePending: (() => void) | null = null;

    const origListProjects = base.listProjects.bind(base);
    base.listProjects = async () => {
      calls += 1;
      await new Promise<void>((resolve) => {
        resolvePending = resolve;
      });
      return origListProjects();
    };

    const cached = createCachedRepository(base, { ttlMs: 20_000 });
    const p1 = cached.listProjects();
    const p2 = cached.listProjects();
    expect(calls).toBe(1);
    resolvePending!();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe(r2);

    // Hata veren çağrı önbelleklenmemeli, sonraki çağrı tekrar denemeli
    let supplyCalls = 0;
    base.listSupplies = async () => {
      supplyCalls += 1;
      if (supplyCalls === 1) throw new Error('Geçici ağ hatası');
      return [];
    };
    await expect(cached.listSupplies()).rejects.toThrow(/Geçici ağ hatası/);
    await expect(cached.listSupplies()).resolves.toEqual([]);
    expect(supplyCalls).toBe(2);
  });

  it('getDashboardData tek çağrıda tüm alt listelerin önbelleğini ısıtır ve mutasyonlar ilgili anahtarları iptal eder', async () => {
    window.localStorage.clear();
    const base = createInMemoryRepository();
    const dashSpy = vi.spyOn(base, 'getDashboardData');
    const spoolsSpy = vi.spyOn(base, 'listSpools');
    const projectsSpy = vi.spyOn(base, 'listProjects');
    const suppliesSpy = vi.spyOn(base, 'listSupplies');

    const cached = createCachedRepository(base, { ttlMs: 30_000 });

    const dash = await cached.getDashboardData();
    expect(dashSpy).toHaveBeenCalledTimes(1);

    // Alt listeler önbellekten gelmeli -> 0 ekstra çağrı!
    const spools = await cached.listSpools();
    const projects = await cached.listProjects();
    const supplies = await cached.listSupplies();
    expect(spoolsSpy).toHaveBeenCalledTimes(0);
    expect(projectsSpy).toHaveBeenCalledTimes(0);
    expect(suppliesSpy).toHaveBeenCalledTimes(0);
    expect(spools.length).toBe(dash.spools.length);
    expect(projects.length).toBe(dash.projects.length);
    expect(supplies.length).toBe(dash.supplies.length);

    // Bir makarada stok düşümü -> spools & dashboard iptal edilmeli, supplies hâlâ önbellekte kalmalı
    const targetSpool = spools[0]!;
    await cached.adjustSpool(targetSpool.id, {
      mode: 'DELTA',
      deltaGrams: -25,
      note: 'Cache invalidation testi',
    });

    const freshSpools = await cached.listSpools();
    expect(spoolsSpy).toHaveBeenCalledTimes(1);
    expect(freshSpools.find((s) => s.id === targetSpool.id)?.remainingGrams).toBe(
      targetSpool.remainingGrams - 25,
    );

    // Supplies etkilenmediği için hâlâ cache'ten dönmeli
    await cached.listSupplies();
    expect(suppliesSpy).toHaveBeenCalledTimes(0);
  });
});
