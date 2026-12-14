import { db } from "@/db";
import { users, verificationCodes } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { createSession, generateCode, sha256, verifyPassword } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return Response.json({ error: "Неверный email или пароль" }, { status: 401 });
  }

  if (!user.verified) {
    // Not confirmed yet: send a fresh code and ask the client to show the code form.
    const code = generateCode();
    await db.delete(verificationCodes).where(and(eq(verificationCodes.email, email), eq(verificationCodes.purpose, "verify")));
    await db.insert(verificationCodes).values({
      email,
      codeHash: sha256(`${email}:${code}`),
      purpose: "verify",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    await sendVerificationEmail(email, code).catch((e) => console.error("[mail]", e));
    return Response.json({ needsVerification: true, email }, { status: 403 });
  }

  await createSession(user.id);
  return Response.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
}
