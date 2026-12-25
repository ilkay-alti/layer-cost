import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('Şifre hash ve doğrulama', () => {
  it('aynı şifre için farklı salt kullanarak farklı hash üretir', async () => {
    const first = await hashPassword('GucluSifre!2026');
    const second = await hashPassword('GucluSifre!2026');

    expect(first).not.toBe(second);
    expect(first).toContain(':');
    expect(second).toContain(':');
  });

  it('doğru şifre için true, yanlış şifre için false döner', async () => {
    const stored = await hashPassword('Atolye3D#99');

    await expect(verifyPassword('Atolye3D#99', stored)).resolves.toBe(true);
    await expect(verifyPassword('YanlisSifre', stored)).resolves.toBe(false);
    await expect(verifyPassword('atolye3d#99', stored)).resolves.toBe(false);
  });

  it('bozuk veya boş hash formatında hata fırlatmadan false döner', async () => {
    await expect(verifyPassword('deneme', '')).resolves.toBe(false);
    await expect(verifyPassword('deneme', 'gecersiz-hash')).resolves.toBe(false);
    await expect(verifyPassword('deneme', 'abc:zzz')).resolves.toBe(false);
    await expect(verifyPassword('deneme', '1234:5678')).resolves.toBe(false);
  });
});
