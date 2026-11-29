import { NaturalHistory } from "../simulation/natural/history";
import { AppShell } from "@/components/app-shell";
import { AstralMasterCard } from "@/components/astraloom/launch-controls";
import { ButtonLink } from "@/components/ui-foundation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SandboxDashboardClient } from "./sandbox-dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!auth.user?.id || auth.user.is_anonymous) return <AppShell>
    <main id="main-content" className="mx-auto w-full max-w-5xl py-6 sm:py-12">
      <AstralMasterCard>
        <h1 className="text-3xl [font-family:var(--ast-serif)] sm:text-5xl">决策总控台</h1>
        <p className="mt-4 max-w-prose text-sm leading-7 text-[var(--ast-secondary)]">登录后，可以用自己的处境发起推演，也能回来查看之前的选择和观察。</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink variant="eclipse" href="/login?next=%2Fapp%2Fdashboard">登录并开始</ButtonLink>
          <ButtonLink variant="horizon" href="/app/simulation/running?demo=1">体验星图示例</ButtonLink>
        </div>
      </AstralMasterCard>
    </main>
  </AppShell>;
  return <AppShell><SandboxDashboardClient /><NaturalHistory owner={auth.user.id}/></AppShell>;
}
