import { redirect } from "next/navigation";
import { z } from "zod";

import { AppShell } from "@/components/app-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { FormalIntakeClient } from "./formal-intake-client";

export const dynamic = "force-dynamic";

export default async function IntakePage({ searchParams }: { searchParams?: Promise<{ preset?: string | string[]; evidence_run?: string | string[] }> }) {
  const { preset, evidence_run } = (await searchParams) ?? {};
  const evidence = z.string().uuid().safeParse(evidence_run).data;
  const selected = preset === "career" || preset === "collab" || preset === "relationship" ? preset : undefined;
  const supabase = await createSupabaseServerClient();
  const { data: auth } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };

  if (!auth.user?.id || auth.user.is_anonymous) {
    const next = new URLSearchParams();
    if (selected) next.set("preset", selected);
    if (evidence) next.set("evidence_run", evidence);
    redirect(next.size ? `/login?next=${encodeURIComponent(`/app/new/intake?${next}`)}` : "/login");
  }

  return (
    <AppShell>
      <FormalIntakeClient key={`${selected ?? "new"}/${evidence ?? ""}`} preset={selected} evidenceRun={evidence} />
    </AppShell>
  );
}
