import { getCurrentUser, destroySession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  return Response.json({ user });
}

export async function DELETE() {
  await destroySession();
  return Response.json({ ok: true });
}
