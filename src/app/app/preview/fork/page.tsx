import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ForkDemo } from "@/components/scenario-fork/fork-demo";
import { ButtonLink, EpistemicSigil, MonolithCard } from "@/components/ui-foundation";
import { digestShareToken, isShareToken, shareSummarySchema, type ShareSummary } from "@/lib/product-workspace/share-summary";
import { getServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Astraloom · 只读推演简报",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function readSnapshot(token: string | string[]): Promise<ShareSummary | null> {
  if (typeof token !== "string" || !isShareToken(token)) return null;
  try {
    const client = getServiceRoleSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.from("workspace_shared_snapshots")
      .select("horizon,people,scenarios,recorded_events,conditional_findings,reality_sources,declared_assumptions")
      .eq("token_hash", digestShareToken(token)).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (error) return null;
    return shareSummarySchema.safeParse(data).data ?? null;
  } catch {
    return null;
  }
}

export default async function ForkPreviewPage({ searchParams }: { searchParams: Promise<{ share?: string | string[] }> }) {
  const { share } = await searchParams;
  if (share === undefined) return <AppShell><ForkDemo /></AppShell>;
  const summary = await readSnapshot(share);
  return <AppShell navigation="isolated">
    <main id="main-content" className="mx-auto max-w-3xl py-8">
      <MonolithCard innerClassName="space-y-5 p-7 sm:p-10">
        <h1 className="astral-ink-moonlight text-3xl sm:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
          {summary ? "只读推演简报" : "分享链接不可用"}
        </h1>
        {summary ? <>
          <EpistemicSigil state="simulation">脱敏摘要 · {summary.horizon === "30_days" ? "30" : "90"} 天</EpistemicSigil>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              ["推演路径", summary.scenarios],
              ["参与角色", summary.people],
              ["主路径记录事件", summary.recorded_events],
              ["主路径条件结论", summary.conditional_findings],
              ["现实来源", summary.reality_sources],
              ["条件假设", summary.declared_assumptions],
            ].map(([label, value]) => <div key={label} className="border-b border-[var(--astral-hair)] py-2">
              <dt className="text-sm text-[var(--astral-silver)]">{label}</dt>
              <dd className="mt-1 font-mono text-2xl text-[var(--astral-gold)]">{value}</dd>
            </div>)}
          </dl>
        </> : <p className="text-sm text-[var(--astral-silver)]">请向分享者索取新的链接。</p>}
        <ButtonLink href="/" variant="horizon">了解 Astraloom</ButtonLink>
      </MonolithCard>
    </main>
  </AppShell>;
}
