import { redirect } from "next/navigation";
import { z } from "zod";

import { AppShell } from "@/components/app-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { FormalIntakeClient } from "./formal-intake-client";

import { NaturalIntakeClient } from "./natural-intake-client";
import { SavedRealityIntake } from "./saved-reality-intake";

export const dynamic = "force-dynamic";

export default async function IntakePage({
  searchParams,
}: {
  searchParams?: Promise<{
    mode?: string;
    observation?: string;
    reality?: string | string[];
    evidence_run?: string | string[];
  }>;
}) {
  const { evidence_run, reality, mode, observation } =
    (await searchParams) ?? {};
  const observationId = z.string().uuid().safeParse(observation).data;
  const evidence = z.string().uuid().safeParse(evidence_run).data;
  const supabase = await createSupabaseServerClient();
  const { data: auth } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };

  if (!auth.user?.id || auth.user.is_anonymous) {
    const next = new URLSearchParams();
    if (reality === "continue") next.set("reality", "continue");
    if (mode === "guided") next.set("mode", "guided");
    if (observationId) next.set("observation", observationId);
    if (evidence) next.set("evidence_run", evidence);
    redirect(
      next.size
        ? `/login?next=${encodeURIComponent(`/app/new/intake?${next}`)}`
        : "/login",
    );
  }

  let priorReality = "",
    priorQuestion = "";
  if (observationId && supabase) {
    const observation = await supabase
      .from("natural_run_observations")
      .select("run_id,note")
      .eq("user_id", auth.user.id)
      .eq("id", observationId)
      .maybeSingle();
    if (observation.error) throw new Error("暂时无法读取现实回访");
    if (observation.data) {
      const run = await supabase
        .from("natural_simulation_runs")
        .select("snapshot,question")
        .eq("id", observation.data.run_id)
        .eq("user_id", auth.user.id)
        .single();
      if (run.error) throw new Error("暂时无法读取原处境");
      priorReality =
        run.data.snapshot.reality +
        "\n后来实际发生的事：" +
        observation.data.note;
      priorQuestion = run.data.question;
    }
  }
  return (
    <AppShell>
      {reality === "continue" ? (
        <SavedRealityIntake />
      ) : mode === "guided" ? (
        <FormalIntakeClient key={evidence ?? "new"} evidenceRun={evidence} />
      ) : (
        <NaturalIntakeClient
          initialReality={priorReality}
          initialQuestion={priorQuestion}
          evidenceRun={evidence}
        />
      )}
    </AppShell>
  );
}
