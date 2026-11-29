import type { SupabaseClient } from "@supabase/supabase-js";

import { usedCorrectionSourceRunId } from "./outcomes/used-corrections.server";
import { projectFormalSandboxResult } from "./result-projection.server";

export async function readOwnedResult(client: SupabaseClient, ownerId: string, runId: string) {
  const { data, error } = await client.from("simulations")
    .select("id,status,seed_context_id,result_bundle,completed_at")
    .eq("id", runId).eq("user_id", ownerId).eq("execution_version", "formal-account-sandbox-m1-v1").maybeSingle();
  if (error) return { ok: false, code: "persistence_failed", status: 500 } as const;
  if (!data) return { ok: false, code: "run_not_found", status: 404 } as const;
  if (data.status !== "completed" || !data.result_bundle) return { ok: false, code: "run_not_completed", status: 409 } as const;

  const projectionFailure = { ok: false, code: "result_projection_unavailable", status: 500 } as const;
  const correctionSources = new Map<string, unknown>();
  let sourceRunId: string | undefined;
  try { sourceRunId = usedCorrectionSourceRunId(data.result_bundle); }
  catch { return projectionFailure; }

  if (sourceRunId) {
    const source = await client.from("simulations").select("id,result_bundle")
      .eq("id", sourceRunId).eq("user_id", ownerId)
      .eq("execution_version", "formal-account-sandbox-m1-v1").eq("status", "completed").maybeSingle();
    if (!source.error && source.data) {
      if (source.data.id !== sourceRunId || !source.data.result_bundle) return projectionFailure;
      correctionSources.set(sourceRunId, source.data.result_bundle);
    }
  }
  const projection = projectFormalSandboxResult(data.result_bundle, { correctionSources });
  if (!projection) return projectionFailure;
  return { ok: true, seedId:data.seed_context_id as string, acceptedAt:data.result_bundle?.inputSnapshot?.acceptedAt as string | undefined, completedAt: data.completed_at as string | null, projection } as const;
}
