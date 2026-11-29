"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { FormalRunStarter } from "@/components/formal-sandbox/run-starter";
import { sandboxOverviewSchema, type SandboxOverview } from "@/lib/sandbox-overview/overview.server";
import { Button, ButtonLink } from "@/components/ui-foundation";
import { FormalRelationMap, type RelationMapModel } from "@/components/graph/formal-relation-map";
import { overviewRelationMap } from "@/components/graph/relation-map-adapters";

type Mode = "people" | "agents" | "graph";
type View = {
  people: Array<{ label: string; relationship: string; kind: "user_core" | "user_variant" | "npc" }>;
  agents: Array<{ label: string; kind: "user_core" | "user_variant" | "npc"; confidence: string; missing: string }>;
  graph: { locked: boolean; edges: Array<{ from: string; to: string; relationship: string; confidence: string; strength: string; pressure: string; gap: string }> };
};

const kindLabel = { user_core: "本人", user_variant: "平行自我", npc: "NPC" };

export function AccountExploration({ mode, view, runningHref = null, runStarter = null, relationMap }: { mode: Mode; view: View; runningHref?: string | null; runStarter?: React.ReactNode; relationMap?: RelationMapModel }) {
  const title = mode === "people" ? "当前链人物" : mode === "agents" ? "当前分身快照" : "关系图与只读摘要";
  return <section id="main-content" className="mx-auto max-w-6xl py-8 sm:py-14">
    <header className="border-b border-white/10 pb-7"><p className="font-mono text-[11px] uppercase tracking-[.16em] text-[var(--evidence-gold)]">ASTRALOOM / 数字生命</p><h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">{title}</h1><p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">查看已保存的人物、分身和关系摘要。需要补充事实时，请返回资料确认流程。</p></header>
    {mode === "graph" && relationMap ? <FormalRelationMap key={JSON.stringify([relationMap.nodes, relationMap.edges.map(item => [item.key, item.from, item.to, item.label])])} model={relationMap} /> : null}
    {mode === "people" ? <div className="mt-7 space-y-3">{view.people.length ? view.people.map((person) => <article key={`${person.label}-${person.kind}`} className="border border-white/10 p-4"><p className="text-lg font-semibold text-[var(--text-primary)]">{person.label}</p><p className="mt-1 text-sm text-[var(--text-secondary)]">{kindLabel[person.kind]}，{person.relationship}</p></article>) : <Empty label="当前链尚无已确认人物" />}</div> : null}
    {mode === "agents" ? <div className="mt-7 grid gap-4 md:grid-cols-2">{view.agents.length ? view.agents.map((agent) => <article key={`${agent.label}-${agent.kind}`} className="border border-white/10 p-4"><p className="text-lg font-semibold text-[var(--text-primary)]">{agent.label}</p><p className="mt-1 text-sm text-[var(--text-secondary)]">{kindLabel[agent.kind]}</p><dl className="mt-4 grid gap-2 text-sm"><div><dt className="text-[var(--text-muted)]">置信</dt><dd>{agent.confidence}</dd></div><div><dt className="text-[var(--text-muted)]">缺失字段</dt><dd>{agent.missing}</dd></div></dl></article>) : <Empty label="当前链尚无不可变 Agent 快照" />}</div> : null}
    {mode === "graph" ? <details open={!relationMap} className="mt-7 rounded-md border border-[var(--mf-border)] p-4"><summary className="min-h-11 cursor-pointer py-3 font-semibold">原关系摘要与锁定状态</summary><p className="text-sm text-[var(--text-secondary)]">{view.graph.locked ? "当前 Graph 已锁定，只读。" : "当前 Graph 尚未锁定，浏览模式不提供权重编辑。"}</p>{view.graph.edges.length ? <div className="mt-5 grid gap-4 md:grid-cols-2">{view.graph.edges.map((edge) => <article key={`${edge.from}-${edge.to}-${edge.relationship}`} className="border border-white/10 p-4"><h2 className="text-lg font-semibold text-[var(--text-primary)]">{edge.from} → {edge.to}</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">{edge.relationship}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-[var(--text-muted)]">置信</dt><dd>{edge.confidence}</dd></div><div><dt className="text-[var(--text-muted)]">强弱范围</dt><dd>{edge.strength}</dd></div><div><dt className="text-[var(--text-muted)]">压力</dt><dd>{edge.pressure}</dd></div><div><dt className="text-[var(--text-muted)]">信息缺口</dt><dd>{edge.gap}</dd></div></dl></article>)}</div> : <Empty label="当前锁定链尚无可展示关系" />}</details> : null}
    {runStarter ? <div className="mt-8 border-t border-white/15 pt-6">{runStarter}</div> : null}
    <footer className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6"><Link href="/app/new/intake" className="min-h-10 rounded border border-white/15 px-4 py-3 text-sm font-semibold active:scale-95">Start 中确认或补充</Link>{runningHref ? <Link href={runningHref} className="min-h-10 rounded border border-white/15 px-4 py-3 text-sm font-semibold active:scale-95">打开当前 Run</Link> : <span className="min-h-10 px-4 py-3 text-sm text-[var(--text-muted)]">No current Run</span>}</footer>
  </section>;
}

function Empty({ label }: { label: string }) { return <p className="mt-7 border border-dashed border-white/15 p-5 text-sm text-[var(--text-secondary)]">{label}</p>; }

export function AccountExplorationPage({ mode }: { mode: Mode }) {
  const [overview, setOverview] = useState<SandboxOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [unauthenticated, setUnauthenticated] = useState(false);
  useEffect(() => { let active = true; const controller = new AbortController(); void fetch("/api/sandbox-overview", { cache: "no-store", signal: controller.signal }).then(async response => { if (response.status === 401) { if (active) { setUnauthenticated(true); setFailed(true); } return; } const body = await response.json().catch(() => null); const parsed = sandboxOverviewSchema.safeParse(body?.overview); if (!response.ok || body?.ok !== true || !parsed.success) throw new Error("unavailable"); if (active) setOverview(parsed.data); }).catch(() => { if (active) setFailed(true); }); return () => { active = false; controller.abort(); }; }, [attempt]);
  if (failed) return <AppShell><section className="mx-auto max-w-6xl space-y-4 py-12"><p role="alert">{unauthenticated ? "登录已过期，请登录后继续查看当前账户资料。" : "无法读取当前账户链，未显示旧缓存或推断数据。"}</p>{unauthenticated ? <ButtonLink href={`/login?next=${encodeURIComponent(`/app/new/${mode}`)}`}>登录后继续</ButtonLink> : null}<Button variant="secondary" onClick={() => { setFailed(false); setUnauthenticated(false); setAttempt(value => value + 1); }}>重新读取账户资料</Button></section></AppShell>;
  if (!overview) return <AppShell><section className="mx-auto max-w-6xl py-12"><p role="status">正在读取当前账户链</p></section></AppShell>;
  const labels = new Map(overview.people.items.map(person => [person.key, person.label]));
  const view: View = {
    people: overview.people.items,
    agents: overview.people.items.map(person => ({ label: person.label, kind: person.kind, confidence: "当前投影未建模", missing: "当前投影未建模" })),
    graph: { locked: overview.graph.locked, edges: overview.relations.items.map(edge => ({ from: labels.get(edge.fromPersonKey) ?? "当前参与者", to: labels.get(edge.toPersonKey) ?? "当前参与者", relationship: edge.label, confidence: "当前投影未建模", strength: "当前投影未建模", pressure: "当前投影未建模", gap: "当前投影未建模" })) },
  };
  return <AppShell><AccountExploration mode={mode} view={view} relationMap={mode === "graph" ? overviewRelationMap(overview) : undefined} runningHref={overview.running.href} runStarter={mode === "graph" && overview.graph.locked ? <FormalRunStarter /> : null} /></AppShell>;
}
