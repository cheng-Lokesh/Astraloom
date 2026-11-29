import { redirect } from "next/navigation";
import { z } from "zod";

import { AppShell } from "@/components/app-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { FormalIntakeClient } from "./formal-intake-client";

import { SavedRealityIntake } from "./saved-reality-intake";

export const dynamic = "force-dynamic";

export default async function IntakePage({ searchParams }: { searchParams?: Promise<{ reality?: string | string[]; evidence_run?: string | string[] }> }) {
  const { evidence_run, reality } = (await searchParams) ?? {};
  const evidence = z.string().uuid().safeParse(evidence_run).data;
  const supabase = await createSupabaseServerClient();
  const { data: auth } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };

  if (!auth.user?.id || auth.user.is_anonymous) {
    const next = new URLSearchParams();
    if (reality === "continue") next.set("reality", "continue");
    if (evidence) next.set("evidence_run", evidence);
    redirect(next.size ? `/login?next=${encodeURIComponent(`/app/new/intake?${next}`)}` : "/login");
  }

  return (
    <AppShell>
      {reality === "continue" ? <SavedRealityIntake /> : <FormalIntakeClient key={evidence ?? "new"} evidenceRun={evidence} />}
    </AppShell>
  );
}
