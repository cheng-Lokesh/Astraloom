import { NaturalHistory } from "../simulation/natural/history";
import { AppShell } from "@/components/app-shell";
import { ButtonLink, MonolithCard } from "@/components/ui-foundation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ArchiveHistoryClient } from "./archive-history-client";

export const dynamic = "force-dynamic";

export default async function ArchivePage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!auth.user?.id || auth.user.is_anonymous) return <AppShell>
    <main id="main-content" className="mx-auto w-full max-w-5xl py-6 sm:py-12">
      <MonolithCard innerClassName="space-y-5 p-6 sm:p-9">
        <h1 className="astral-ink-moonlight text-3xl sm:text-5xl">档案与校准复盘</h1>
        <p className="text-sm text-[var(--astral-silver)]">登录后可回看已完成的推演，比较两次选择，并补记现实中的结果。</p>
        {supabase ? <ButtonLink variant="eclipse" href="/login?next=%2Fapp%2Farchive">登录查看档案</ButtonLink>
          : <p role="status" className="text-sm text-[var(--astral-ash)]">当前环境的登录服务尚未配置。</p>}
      </MonolithCard>
    </main>
  </AppShell>;

  return <ArchiveHistoryClient timeUnavailableLabel="时间不可用" naturalHistory={<NaturalHistory owner={auth.user.id}/>} />;
}
