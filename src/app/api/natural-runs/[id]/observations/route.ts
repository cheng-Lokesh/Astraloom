import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";
import type { NaturalSnapshot } from "@/lib/natural-simulation/run.server";

const schema = z
  .object({
    requestId: z.string().uuid(),
    lane: z.number().int().min(0).max(2),
    eventNumber: z.number().int().positive().max(20),
    note: z.string().trim().min(1).max(1000),
  })
  .strict();
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const trace = crypto.randomUUID();
  const reply = (status: number, data: object) =>
    Response.json(
      { ...data, trace_id: trace },
      { status, headers: { "cache-control": "private, no-store" } },
    );
  const { id } = await params;
  const client = await createSupabaseServerClient();
  const user = (await client?.auth.getUser())?.data.user;
  if (!client || !user || user.is_anonymous)
    return reply(401, { error_code: "sign_in_required" });
  if (!z.string().uuid().safeParse(id).success)
    return reply(404, { error_code: "run_not_found" });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(422, { error_code: "invalid_observation" });
  const { requestId, lane, eventNumber, note } = parsed.data;
  const run = await client
    .from("natural_simulation_runs")
    .select("snapshot")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (run.error) return reply(503, { error_code: "read_failed" });
  if (!run.data) return reply(404, { error_code: "run_not_found" });
  const snapshot = run.data.snapshot as NaturalSnapshot;
  if (!snapshot.paths[lane]?.events.some((event) => event.id === eventNumber))
    return reply(422, { error_code: "unknown_event" });
  const service = getServiceRoleSupabaseClient();
  if (!service) return reply(503, { error_code: "write_failed" });
  const saved = await service
    .from("natural_run_observations")
    .insert({
      id: requestId,
      user_id: user.id,
      run_id: id,
      lane,
      event_number: eventNumber,
      note,
    });
  if (!saved.error) return reply(201, { id: requestId });
  if (saved.error.code === "23505") {
    const existing = await client
      .from("natural_run_observations")
      .select("lane,event_number,note")
      .eq("id", requestId)
      .eq("user_id", user.id)
      .eq("run_id", id)
      .maybeSingle();
    if (
      existing.data?.lane === lane &&
      existing.data.event_number === eventNumber &&
      existing.data.note === note
    )
      return reply(200, { id: requestId });
    return reply(409, { error_code: "observation_conflict" });
  }
  return reply(503, { error_code: "write_failed" });
}
