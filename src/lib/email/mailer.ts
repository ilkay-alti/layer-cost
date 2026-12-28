import { buildPasswordResetEmail, buildVerificationEmail } from './templates';

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendMailResult {
  delivered: boolean;
  mode: 'resend' | 'console';
}

export function getAppBaseUrl(request?: Request): string {
  const configured = process.env.AUTH_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (request) {
    return new URL(request.url).origin.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export async function sendMail(input: SendMailInput): Promise<SendMailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (apiKey) {
    const from = process.env.EMAIL_FROM?.trim() || 'LayerCost <onboarding@resend.dev>';
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(
        `E-posta gönderimi başarısız oldu (${response.status}): ${errorBody.slice(0, 200)}`,
      );
    }

    return { delivered: true, mode: 'resend' };
  }

  if (process.env.NODE_ENV !== 'production') {
    console.warn(
      `[LayerCost Mailer] To: ${input.to} | Subject: ${input.subject}\n${input.text}`,
    );
    return { delivered: true, mode: 'console' };
  }

  throw new Error('E-posta sağlayıcısı yapılandırılmamış (RESEND_API_KEY eksik).');
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
  baseUrl: string;
}): Promise<SendMailResult> {
  const verifyUrl = `${params.baseUrl.replace(/\/+$/, '')}/verify-email?token=${encodeURIComponent(params.token)}`;
  const email = buildVerificationEmail({ name: params.name, verifyUrl, expiresHours: 24 });
  return sendMail({
    to: params.to,
    ...email,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  token: string;
  baseUrl: string;
}): Promise<SendMailResult> {
  const resetUrl = `${params.baseUrl.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(params.token)}`;
  const email = buildPasswordResetEmail({ name: params.name, resetUrl, expiresMinutes: 60 });
  return sendMail({
    to: params.to,
    ...email,
  });
}
