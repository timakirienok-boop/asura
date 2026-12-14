import { db } from "@/db";
import { users, verificationCodes } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { generateCode, hashPassword, sha256 } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Step 1 of registration: create (or update) an unverified account and email a 6-digit code.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 40) || null;

  if (!EMAIL_RE.test(email)) return Response.json({ error: "Введите корректный email" }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Пароль должен быть не короче 8 символов" }, { status: 400 });

  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing?.verified) {
    return Response.json({ error: "Этот email уже зарегистрирован" }, { status: 409 });
  }

  if (existing) {
    await db.update(users).set({ passwordHash: hashPassword(password), name }).where(eq(users.id, existing.id));
  } else {
    await db.insert(users).values({ email, passwordHash: hashPassword(password), name, verified: false });
  }

  const code = generateCode();
  await db.delete(verificationCodes).where(and(eq(verificationCodes.email, email), eq(verificationCodes.purpose, "verify")));
  await db.insert(verificationCodes).values({
    email,
    codeHash: sha256(`${email}:${code}`),
    purpose: "verify",
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  try {
    await sendVerificationEmail(email, code);
  } catch (e) {
    console.error("[mail] failed to send code", e);
    return Response.json({ error: "Не удалось отправить письмо. Проверьте настройки SMTP." }, { status: 502 });
  }

  return Response.json({ ok: true, email });
}
