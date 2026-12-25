import { describe, expect, it } from 'vitest';
import { buildJobsCsv, buildSpoolsCsv, escapeCsvCell } from './csv';
import { createDemoSeed } from '@/lib/repository/demo-seed';

describe('Excel uyumlu CSV dışa aktarma (UTF-8 BOM ve güvenlik)', () => {
  it('CSV Formula Injection karakterlerini tek tırnak ile nötrler ancak negatif sayıları bozmaz', () => {
    expect(escapeCsvCell('=SUM(A1:A10)')).toBe('"\'=SUM(A1:A10)"');
    expect(escapeCsvCell('+cmd|"/c calc"')).toBe('"\'+cmd|""/c calc"""');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('-danger')).toBe('"\'-danger"');
    expect(escapeCsvCell(-45)).toBe('-45');
    expect(escapeCsvCell('Normal;Metin')).toBe('"Normal;Metin"');
    expect(escapeCsvCell('PLA Turuncu')).toBe('PLA Turuncu');
  });

  it('makara stoğu CSV çıktısı UTF-8 BOM ile başlar ve Türkçe başlıklar içerir', () => {
    const seed = createDemoSeed();
    const csv = buildSpoolsCsv(seed.spools, 'TRY');

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toContain('Marka;Makara Adı;Materyal');
    expect(lines.length).toBe(seed.spools.length + 1);
    expect(csv).toContain('PLA Matte Kömür');
    expect(csv).toContain('LC-PLA-KOMUR-01');
  });

  it('baskı geçmişi CSV çıktısı UTF-8 BOM, durum ve COGS alanlarını içerir', () => {
    const seed = createDemoSeed();
    const csv = buildJobsCsv(seed.jobs, 'TRY');

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toContain('Baskı Başlığı;Durum;Adet');
    expect(lines.length).toBe(seed.jobs.length + 1);
    expect(csv).toContain('Çok Renkli Masa Organizeri #14');
  });
});
