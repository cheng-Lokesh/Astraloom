import Link from "next/link";
import { Feedback } from "./feedback";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { ButtonLink, MonolithCard } from "@/components/ui-foundation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NaturalSnapshot } from "@/lib/natural-simulation/run.server";
export const dynamic = "force-dynamic";
export default async function NaturalResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const client = await createSupabaseServerClient();
  const user = (await client?.auth.getUser())?.data.user;
  if (!client || !user || user.is_anonymous)
    redirect(
      "/login?next=" + encodeURIComponent("/app/simulation/natural/" + id),
    );
  const { data, error } = await client
    .from("natural_simulation_runs")
    .select("snapshot")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("暂时无法读取这次推演");
  if (!data) notFound();
  const run = data.snapshot as NaturalSnapshot;
  const observations = await client
    .from("natural_run_observations")
    .select("id,lane,event_number,note")
    .eq("run_id", id)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  return (
    <AppShell>
      <main className="mx-auto max-w-4xl space-y-6 py-8" id="main-content">
        <header>
          <p>未来 {run.horizon} 天 · 条件模拟</p>
          <h1 className="mt-2 text-3xl [font-family:var(--ast-serif)]">
            {run.question}
          </h1>
        </header>
        <details>
          <summary>本轮起点与依据</summary>
          <p className="my-2 whitespace-pre-wrap">{run.reality}</p>
          <p>
            {run.aiUsed ? "采用了 AI 整理的材料" : "使用本次填写的材料"}。
            {run.generatedDevelopments > 0
              ? "其中 " +
                run.generatedDevelopments +
                " 次互动采用了 AI 生成的具体进展。"
              : "互动由本地规则生成，具体人物身份与外部变化仍属未知。"}
            命理时间约束
            {run.timing.status === "attached"
              ? "已授权，本人两次主动行动的最短间隔为 " +
                Math.ceil(run.horizon * run.timing.reduction) +
                " 天。"
              : "未启用。"}{" "}
            {run.timing.cautiousExpansion &&
              "本人遇阻时，需先处理卡点或得到回应，才能扩大交流范围。"}{" "}
            中途出现的新人物只属于相应模拟路径。
          </p>
        </details>
        {run.paths.map((path, i) => (
          <MonolithCard key={i} innerClassName="space-y-4 p-5">
            <h2 className="text-xl">可能走向 {i + 1}</h2>
            <p>{path.observation.text}</p>
            {path.observation.events.length > 0 && (
              <p className="text-sm">
                对应事件{" "}
                {path.observation.events.map((n) => (
                  <a
                    className="mr-2 underline"
                    href={"#path-" + i + "-" + n}
                    key={n}
                  >
                    {n}
                  </a>
                ))}
              </p>
            )}
            <details open={i === 0}>
              <summary>查看 {path.events.length} 个模拟事件</summary>
              <ol className="space-y-3 pt-3">
                {path.events.map((event) => (
                  <li id={"path-" + i + "-" + event.id} key={event.id}>
                    <strong>第 {event.day} 天</strong>　{event.text}
                    {event.previous.length > 0 && (
                      <small className="block">
                        承接事件 {event.previous.join("、")}
                      </small>
                    )}
                  </li>
                ))}
              </ol>
            </details>
            {path.actors.some((a) => a.origin === "encounter") && (
              <p>
                过程中出现的模拟人物：
                {path.actors
                  .filter((a) => a.origin === "encounter")
                  .map((a) => a.label + "（事件 " + a.arrivedAt + "）")
                  .join("、")}
              </p>
            )}
            {path.constrainedTurns > 0 && (
              <p>
                本人的主动行动在 {path.constrainedTurns} 个时点受到节奏约束。
              </p>
            )}
            {path.cautiousTurns > 0 && (
              <p>
                在 {path.cautiousTurns}{" "}
                个时点，遇阻后扩大交流范围的选项受到命理假设限制。
              </p>
            )}
          </MonolithCard>
        ))}
        <p className="text-sm">
          每条走向都是一次随机模拟。出现次数不能用来估计现实概率。
        </p>
        <section className="space-y-3">
          <h2 className="text-xl">现实回访</h2>
          <Feedback
            id={id}
            events={run.paths.flatMap((path, i) =>
              path.events.map((e) => ({
                value: i + "/" + e.id,
                label: "走向 " + (i + 1) + " · 第 " + e.day + " 天 · " + e.text,
              })),
            )}
          />
          {observations.error && <p>暂时无法读取以往回访。</p>}
          {observations.data?.map((row) => (
            <p key={row.id}>
              走向 {row.lane + 1} · 事件 {row.event_number} 的现实反馈：
              {row.note}　
              <Link
                className="underline"
                href={"/app/new/intake?observation=" + row.id}
              >
                带入下次推演
              </Link>
            </p>
          ))}
        </section>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/app/new/intake" variant="eclipse">
            开始新的推演
          </ButtonLink>
          <ButtonLink href="/app/archive">回到档案</ButtonLink>
        </div>
      </main>
    </AppShell>
  );
}
