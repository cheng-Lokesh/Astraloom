import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";

const bodySchema = z.object({confirmation: z.literal("DELETE MY ACCOUNT")}).strict();

export async function DELETE(request: Request) {
  const reply = (status: number, error_code: string | null) =>
    NextResponse.json({ok: status === 200, error_code}, {status, headers: {"Cache-Control": "no-store"}});
  if (request.headers.get("origin") !== new URL(process.env.NEXT_PUBLIC_APP_URL || request.url).origin) return reply(403, "origin_mismatch");
  const client = await createSupabaseServerClient();
  if (!client) return reply(503, "account_unavailable");
  const {data, error} = await client.auth.getUser();
  if (error || !data.user || data.user.is_anonymous) return reply(401, "unauthenticated");
  if (!bodySchema.safeParse(await request.json().catch(() => null)).success) return reply(422, "confirmation_required");
  const {data:session} = await client.auth.getClaims();
  const now = Date.now() / 1000;
  const recent = session?.claims.sub === data.user.id && session.claims.amr?.some(entry =>
    typeof entry === "object" && Number.isFinite(entry.timestamp) &&
    entry.timestamp <= now && now - entry.timestamp <= 15 * 60);
  if (!recent) return reply(403, "recent_login_required");
  const admin = getServiceRoleSupabaseClient();
  if (!admin) return reply(503, "account_unavailable");
  const removed = await admin.auth.admin.deleteUser(data.user.id);
  if (removed.error) return reply(503, "deletion_failed");
  await client.auth.signOut({scope: "local"});
  return reply(200, null);
}
