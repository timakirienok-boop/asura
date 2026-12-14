import { db } from "@/db";
import { users, verificationCodes } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { generateCode, sha256 } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

// Sends a new confirmation code (max once per 60 seconds per email).
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || user.verified) return Response.json({ error: "Аккаунт не найден" }, { status: 404 });

  const [last] = await db
    .select()
    .from(verificationCodes)
    .where(and(eq(verificationCodes.email, email), eq(verificationCodes.purpose, "verify")))
    .orderBy(desc(verificationCodes.createdAt))
    .limit(1);
  if (last && Date.now() - new Date(last.createdAt).getTime() < 60_000) {
    return Response.json({ error: "Подождите минуту перед повторной отправкой" }, { status: 429 });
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
    console.error("[mail]", e);
    return Response.json({ error: "Не удалось отправить письмо" }, { status: 502 });
  }
  return Response.json({ ok: true });
}
