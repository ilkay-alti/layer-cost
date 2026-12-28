import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPasswordResetEmail, buildVerificationEmail, escapeHtml } from './templates';
import {
  getAppBaseUrl,
  sendMail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './mailer';

describe('email templates & mailer', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('escapeHtml ve şablonlar XSS içeriklerini güvenli şekilde kaçışlar', () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;',
    );

    const verify = buildVerificationEmail({
      name: '<b>Atölye</b>',
      verifyUrl: 'https://layercost.app/verify-email?token=tok123',
    });
    expect(verify.html).toContain('&lt;b&gt;Atölye&lt;/b&gt;');
    expect(verify.text).toContain('https://layercost.app/verify-email?token=tok123');

    const reset = buildPasswordResetEmail({
      name: 'Deneme',
      resetUrl: 'https://layercost.app/reset-password?token=rst123',
    });
    expect(reset.html).toContain('Şifremi Sıfırla');
    expect(reset.text).toContain('60 dakika');
  });

  it('getAppBaseUrl sondaki eğik çizgiyi temizler', () => {
    process.env.AUTH_URL = 'https://app.layercost.com///';
    expect(getAppBaseUrl()).toBe('https://app.layercost.com');
  });

  it('RESEND_API_KEY varken Resend API çağırır ve hata durumunda exception fırlatır', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.EMAIL_FROM = 'LayerCost <noreply@layercost.test>';

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      text: async () => '{"id":"msg_1"}',
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await sendVerificationEmail({
      to: 'ali@atolye.com',
      name: 'Ali',
      token: 'raw-token-value',
      baseUrl: 'https://app.layercost.com',
    });
    expect(result).toEqual({ delivered: true, mode: 'resend' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer re_test_key' }),
      }),
    );

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      text: async () => 'Forbidden domain',
    });
    await expect(
      sendPasswordResetEmail({
        to: 'ali@atolye.com',
        name: 'Ali',
        token: 'raw-token-value',
        baseUrl: 'https://app.layercost.com',
      }),
    ).rejects.toThrow(/403/);
  });

  it('geliştirme ortamında konsol fallback kullanır, production ortamında eksik anahtarda hata verir', async () => {
    delete process.env.RESEND_API_KEY;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
    const devRes = await sendMail({
      to: 'dev@atolye.com',
      subject: 'Test',
      html: '<p>Hi</p>',
      text: 'Hi',
    });
    expect(devRes).toEqual({ delivered: true, mode: 'console' });
    expect(warnSpy).toHaveBeenCalled();

    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    await expect(
      sendMail({
        to: 'prod@atolye.com',
        subject: 'Test',
        html: '<p>Hi</p>',
        text: 'Hi',
      }),
    ).rejects.toThrow(/RESEND_API_KEY/);
  });
});
