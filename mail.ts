import nodemailer, { type Transporter } from "nodemailer";

// SMTP settings come from environment variables:
// SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM (optional), SMTP_SECURE ("true" for port 465)
// If SMTP is not configured, the code is printed to the server log instead (useful for local dev).

let transporter: Transporter | null = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

export async function sendVerificationEmail(to: string, code: string) {
  const html = `
    <div style="font-family:Arial,sans-serif;background:#0b0b0f;color:#fff;padding:32px;border-radius:16px">
      <h2 style="margin:0 0 12px;color:#1ed760">Waveline</h2>
      <p style="font-size:16px;margin:0 0 16px">Ваш код подтверждения:</p>
      <div style="font-size:36px;letter-spacing:10px;font-weight:700;background:#17171f;padding:16px 24px;border-radius:12px;display:inline-block">${code}</div>
      <p style="color:#9ca3af;font-size:13px;margin-top:20px">Код действителен 10 минут. Если это были не вы — просто проигнорируйте письмо.</p>
    </div>`;

  const tx = getTransporter();
  if (!tx) {
    console.log(`[mail] SMTP not configured. Verification code for ${to}: ${code}`);
    return;
  }
  await tx.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "no-reply@waveline.app",
    to,
    subject: `Код подтверждения: ${code}`,
    text: `Ваш код подтверждения Waveline: ${code}. Действителен 10 минут.`,
    html,
  });
}
