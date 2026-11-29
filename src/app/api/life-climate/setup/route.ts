import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createEmptyRealityProfileDraft, realityProfileDraftSchema } from "@/lib/reality-profile/profile";

const schema = z.object({submissionKey:z.string().uuid(), baseline:z.string().trim().min(1).max(240), consent:z.literal(true)}).strict();
export async function POST(request: Request) {
  const reply = (status: number, error_code: string | null) =>
    Response.json({ok:status === 200, error_code}, {status, headers:{"cache-control":"no-store"}});
  const client = await createSupabaseServerClient();
  if (!client) return reply(503, "account_unavailable");
  const {data, error} = await client.auth.getUser();
  if (error || !data.user || data.user.is_anonymous) return reply(401, "unauthenticated");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(422, "invalid_climate_setup");
  const profile = createEmptyRealityProfileDraft();
  profile.lifeModelDomains.identity = [{value:parsed.data.baseline, classification:"fact", evidenceSummary:"本人提供的当前情况"}];
  if (!realityProfileDraftSchema.safeParse(profile).success) return reply(422, "invalid_climate_setup");
  const saved = await client.rpc("initialize_life_climate", {p_key:parsed.data.submissionKey, p_baseline:parsed.data.baseline,
    p_domains:profile.lifeModelDomains, p_consent:parsed.data.consent});
  if (saved.error) {
    if (["idempotency_conflict","existing_situation"].includes(saved.error.message)) return reply(409, saved.error.message);
    return reply(503, "persistence_failed");
  }
  return reply(200, null);
}
