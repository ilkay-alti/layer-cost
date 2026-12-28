export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#09090b;color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#09090b;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#111114;border:1px solid #27272a;border-radius:16px;padding:32px;">
          <tr>
            <td style="padding-bottom:24px;">
              <span style="display:inline-block;background-color:#f59e0b;color:#09090b;font-weight:800;font-size:15px;padding:6px 12px;border-radius:8px;letter-spacing:-0.02em;">LayerCost</span>
            </td>
          </tr>
          <tr>
            <td style="font-size:15px;line-height:1.6;color:#e4e4e7;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding-top:28px;border-top:1px solid #27272a;margin-top:28px;font-size:12px;color:#71717a;">
              Bu e-posta LayerCost hesap güvenliği bildirimi olarak otomatik gönderilmiştir. İşlemi siz başlatmadıysanız güvenle görmezden gelebilirsiniz.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildVerificationEmail(params: {
  name: string;
  verifyUrl: string;
  expiresHours?: number;
}): RenderedEmail {
  const expiresHours = params.expiresHours ?? 24;
  const safeName = escapeHtml(params.name.trim() || 'Kullanıcı');
  const safeUrl = escapeHtml(params.verifyUrl);
  const subject = 'LayerCost — E-posta Adresinizi Doğrulayın';

  const html = wrapEmailLayout(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#fafafa;">Hoş geldiniz, ${safeName}!</h1>
<p style="margin:0 0 20px;color:#a1a1aa;">LayerCost hesabınızı aktifleştirmek ve atölye panelinize giriş yapabilmek için aşağıdaki düğmeye tıklayarak e-posta adresinizi doğrulayın.</p>
<p style="margin:0 0 24px;">
  <a href="${safeUrl}" style="display:inline-block;background-color:#f59e0b;color:#09090b;font-weight:700;font-size:14px;text-decoration:none;padding:12px 24px;border-radius:10px;">E-posta Adresimi Doğrula</a>
</p>
<p style="margin:0 0 8px;font-size:13px;color:#a1a1aa;">Bu bağlantı <strong style="color:#fafafa;">${expiresHours} saat</strong> boyunca geçerlidir ve yalnızca bir kez kullanılabilir.</p>
<p style="margin:0;font-size:12px;color:#71717a;word-break:break-all;">Düğme çalışmazsa bu bağlantıyı tarayıcınıza yapıştırın:<br /><a href="${safeUrl}" style="color:#fbbf24;">${safeUrl}</a></p>`,
  );

  const text = [
    `Merhaba ${params.name.trim() || 'Kullanıcı'},`,
    '',
    'LayerCost hesabınızı aktifleştirmek için aşağıdaki bağlantıyı açın:',
    params.verifyUrl,
    '',
    `Bu bağlantı ${expiresHours} saat boyunca geçerlidir ve tek kullanımlıktır.`,
    'Bu kaydı siz oluşturmadıysanız bu e-postayı görmezden gelebilirsiniz.',
  ].join('\n');

  return { subject, html, text };
}

export function buildPasswordResetEmail(params: {
  name: string;
  resetUrl: string;
  expiresMinutes?: number;
}): RenderedEmail {
  const expiresMinutes = params.expiresMinutes ?? 60;
  const safeName = escapeHtml(params.name.trim() || 'Kullanıcı');
  const safeUrl = escapeHtml(params.resetUrl);
  const subject = 'LayerCost — Şifre Sıfırlama Bağlantısı';

  const html = wrapEmailLayout(
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#fafafa;">Şifre Sıfırlama Talebi</h1>
<p style="margin:0 0 20px;color:#a1a1aa;">Merhaba ${safeName}, LayerCost hesabınız için şifre sıfırlama talebi aldık. Yeni şifrenizi belirlemek için aşağıdaki düğmeye tıklayın.</p>
<p style="margin:0 0 24px;">
  <a href="${safeUrl}" style="display:inline-block;background-color:#f59e0b;color:#09090b;font-weight:700;font-size:14px;text-decoration:none;padding:12px 24px;border-radius:10px;">Şifremi Sıfırla</a>
</p>
<p style="margin:0 0 8px;font-size:13px;color:#a1a1aa;">Bu bağlantı <strong style="color:#fafafa;">${expiresMinutes} dakika</strong> boyunca geçerlidir ve yalnızca bir kez kullanılabilir.</p>
<p style="margin:0;font-size:12px;color:#71717a;word-break:break-all;">Düğme çalışmazsa bu bağlantıyı tarayıcınıza yapıştırın:<br /><a href="${safeUrl}" style="color:#fbbf24;">${safeUrl}</a></p>`,
  );

  const text = [
    `Merhaba ${params.name.trim() || 'Kullanıcı'},`,
    '',
    'LayerCost hesabınız için şifre sıfırlama talebi aldık. Yeni şifrenizi belirlemek için aşağıdaki bağlantıyı açın:',
    params.resetUrl,
    '',
    `Bu bağlantı ${expiresMinutes} dakika boyunca geçerlidir ve tek kullanımlıktır.`,
    'Bu talebi siz oluşturmadıysanız şifreniz değişmeyecektir.',
  ].join('\n');

  return { subject, html, text };
}
