import { db } from "@/db";
import { users, verificationCodes } from "@/db/schema";
import { and, desc, eq, gt } from "drizzle-orm";
import { createSession, sha256, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Step 2: confirm the 6-digit code, activate the account and log the user in.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const code = String(body?.code ?? "").trim();

  if (!email || !/^\d{6}$/.test(code)) {
    return Response.json({ error: "Введите 6-значный код" }, { status: 400 });
  }

  const [record] = await db
    .select()
    .from(verificationCodes)
    .where(and(eq(verificationCodes.email, email), eq(verificationCodes.purpose, "verify"), gt(verificationCodes.expiresAt, new Date())))
    .orderBy(desc(verificationCodes.createdAt))
    .limit(1);

  if (!record) return Response.json({ error: "Код истёк. Запросите новый." }, { status: 400 });
  if (record.attempts >= 5) return Response.json({ error: "Слишком много попыток. Запросите новый код." }, { status: 429 });

  if (record.codeHash !== sha256(`${email}:${code}`)) {
    await db.update(verificationCodes).set({ attempts: record.attempts + 1 }).where(eq(verificationCodes.id, record.id));
    return Response.json({ error: "Неверный код" }, { status: 400 });
  }

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) return Response.json({ error: "Пользователь не найден" }, { status: 404 });

  await db.update(users).set({ verified: true }).where(eq(users.id, user.id));
  await db.delete(verificationCodes).where(eq(verificationCodes.email, email));
  await createSession(user.id);

  return Response.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
}
