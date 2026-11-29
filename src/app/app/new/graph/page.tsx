"use client";

import { useCallback, useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { AccountExplorationPage } from "@/components/account-exploration";
import { FormalSeedSelector } from "@/components/formal-seed-selector";
import { FormalRunStarter } from "@/components/formal-sandbox/run-starter";
import { GraphEvidenceSummary } from "@/components/formal-sandbox/graph-evidence-summary";
import { FormalRelationMap } from "@/components/graph/formal-relation-map";
import { snapshotRelationMap } from "@/components/graph/relation-map-adapters";
import { StatusPill } from "@/components/status-pill";
import { Button, ButtonLink, EmptyState, SurfaceCard } from "@/components/ui-foundation";
import { FormalGraphController, runFormalGraphUiAction, type FormalGraphEdge, type FormalGraphState } from "@/lib/graph/formal-graph-client";

export default function GraphPage() {
  const [controller] = useState(() => new FormalGraphController({ fetcher: (input, init) => fetch(input, init), newId: () => crypto.randomUUID() }));
  const [state, setState] = useState<FormalGraphState>(controller.state);
  const [requestedSeedId, setRequestedSeedId] = useState<string | undefined>(() =>
    typeof window === "undefined" ? undefined : new URLSearchParams(window.location.search).get("seed_id") ?? undefined,
  );
  const sync = useCallback(() => setState({ ...controller.state }), [controller]);
  const run = (work: () => Promise<boolean | void>) => runFormalGraphUiAction(work, sync);

  useEffect(() => {
    if (!requestedSeedId) return;
    void controller.recover(requestedSeedId).then(sync);
  }, [controller, requestedSeedId, sync]);
  const selectSeed = (seedId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("seed_id", seedId);
    window.history.replaceState(null, "", url);
    setRequestedSeedId(seedId);
  };

  if (!requestedSeedId) return <AccountExplorationPage mode="graph" />;
  if (state.phase === "loading") return <AppShell><Loading /></AppShell>;
  return <AppShell><main className="mx-auto max-w-6xl py-6 sm:py-10">
    <a href="#graph-ledger" className="sr-only rounded bg-[#11150f] px-4 py-3 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to relationship ledger</a>
    <Header seedId={state.seed?.id} />
    {state.phase === "unauthenticated" ? <EmptyState className="mt-8" tone="warning" title="Sign in to recover your saved Graph" description="This page reads only the relationship snapshot saved to your account." action={<ButtonLink href="/login" className="!w-auto px-4 py-3">Go to login</ButtonLink>} /> : null}
    {state.phase === "no_seed" ? <EmptyState className="mt-8" title="No submitted scenario yet" description="Submit a formal scenario in intake before opening the relationship ledger." action={<ButtonLink href="/app/new/intake" className="!w-auto px-4 py-3">Go to intake</ButtonLink>} /> : null}
    {state.phase === "no_agents" ? <EmptyState className="mt-8" title="No saved Agent snapshot" description="The Graph is generated only from the selected eligible immutable Agent snapshot." action={<ButtonLink href={`/app/new/agents?seed_id=${state.seed?.id ?? ""}`} className="!w-auto px-4 py-3">Review Agents</ButtonLink>} /> : null}
    {state.phase === "failure" ? <EmptyState className="mt-8" tone="warning" title="Saved Graph ledger could not be recovered" description={state.notice ?? "Please try again."} action={<Button onClick={() => void run(() => controller.recover(requestedSeedId))} className="!w-auto px-4 py-3">Reload Graph ledger</Button>} /> : null}
    {state.phase === "downgraded" ? <Downgraded state={state} reload={() => void run(() => controller.recover(state.seed?.id))} /> : null}
    {state.phase === "safety_downgraded" ? <ReadOnlyHold state={state} reload={() => void run(() => controller.recover(state.seed?.id))} title="Saved safety boundary prevents Graph writes" description="A safety downgrade stopped this action before any write. The earlier read-only Graph remains available, but generation and locking are disabled until the account ledger is refreshed." /> : null}
    {state.phase === "stale_agents" ? <ReadOnlyHold state={state} reload={() => void run(() => controller.recover(state.seed?.id))} title="Saved Agent snapshot needs refresh" description="The Agent snapshot used by this Graph is no longer eligible. The earlier read-only Graph remains available, but generation and locking are disabled until you recover the latest account ledger." /> : null}
    {state.phase === "blocked" ? <Blocked state={state} reload={() => void run(() => controller.recover(state.seed?.id))} /> : null}
    {state.phase === "ready" ? <Ledger state={state} controller={controller} run={run} seeds={controller.availableSeeds} selectSeed={selectSeed} /> : null}
  </main></AppShell>;
}

function Header({ seedId }: { seedId?: string }) {
  return <header className="border-b border-[var(--mf-border)] pb-6"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Step 4 · Relation Graph</p><h1 className="mt-2 font-[var(--font-display)] text-4xl leading-tight text-[var(--text-primary)] sm:text-5xl">Inspect the saved relationship evidence.</h1><p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">This is a read-only evidence ledger. The server derives relationship weights from the saved Agent snapshot; this page cannot edit people, nodes, edges, weights, or lock state.</p><ButtonLink href={`/app/new/agents${seedId ? `?seed_id=${seedId}` : ""}`} variant="ghost" className="!w-auto mt-4 px-4 py-3">Back to Agents</ButtonLink></header>;
}
function Loading() { return <div className="mx-auto max-w-6xl py-10"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Recovering account ledger</p><p className="mt-2 text-sm text-[var(--text-secondary)]">Loading the latest submitted scenario, immutable Agent snapshot, and saved Graph.</p></div>; }

function Downgraded({ state, reload }: { state: FormalGraphState; reload: () => void }) {
  return <div className="mt-8 space-y-6"><EmptyState tone="warning" title="Graph generation is unavailable in conservative mode" description="The saved Agent snapshot is downgraded. It contains no NPC inference or relationship edges, so no Graph can be generated or locked." action={<div className="flex flex-wrap gap-3"><Button onClick={reload} variant="secondary" className="!w-auto px-4 py-3">Reload saved ledger</Button><ButtonLink href="/app/new/people" className="!w-auto px-4 py-3">Review People</ButtonLink></div>} />{state.notice ? <Notice notice={state.notice} reload={reload} /> : null}</div>;
}
function Blocked({ state, reload }: { state: FormalGraphState; reload: () => void }) {
  return <ReadOnlyHold state={state} reload={reload} title="Graph action is blocked" description="The saved safety boundary did not permit this action. No Graph snapshot was written, and later writes are disabled until the account ledger is refreshed." />;
}

function ReadOnlyHold({ state, reload, title, description }: { state: FormalGraphState; reload: () => void; title: string; description: string }) {
  return <div className="mt-8 space-y-6"><EmptyState tone="warning" title={title} description={state.notice ?? description} action={<div className="flex flex-wrap gap-3"><Button onClick={reload} variant="secondary" className="!w-auto px-4 py-3">Reload saved ledger</Button><ButtonLink href="/app/new/agents" className="!w-auto px-4 py-3">Review Agents</ButtonLink></div>} />{state.graph && state.edges.length ? <section aria-label="Preserved read-only Graph"><div className="border border-[#d49b4a]/30 bg-[var(--mf-surface-soft)] p-4 text-sm leading-6 text-[var(--evidence-gold)]"><strong>Previous Graph preserved:</strong> this request performed no write. The saved snapshot remains readable but cannot be generated again or locked in this state.</div><div className="mt-6"><GraphLedger state={state} /></div></section> : null}</div>;
}

function Ledger({ state, controller, run, seeds, selectSeed }: { state: FormalGraphState; controller: FormalGraphController; run: (work: () => Promise<boolean | void>) => Promise<boolean>; seeds: typeof controller.availableSeeds; selectSeed: (seedId: string) => void }) {
  const graph = state.graph;
  const locked = graph?.graph_locked === true;
  return <section id="graph-ledger" className="mt-8 space-y-8">
    <section className="grid gap-5 border-b border-[var(--mf-border)] pb-6 lg:grid-cols-[minmax(0,1fr)_340px]"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Submitted scenario</p><p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">Recovered submitted scenario</p><p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">Only a saved immutable Agent snapshot can be used. Scenario text, trace bodies, and request keys are never shown here.</p><FormalSeedSelector seeds={seeds} selectedSeedId={state.seed?.id ?? ""} onSelect={selectSeed} /></div><SurfaceCard emphasis="dark" className="p-5"><p className="text-xs font-semibold uppercase tracking-[.14em] text-white/60">Eligible Agents</p><p className="mt-2 text-3xl font-semibold text-white">{state.agents.length}</p><p className="mt-1 text-sm leading-6 text-white/65">{state.agents.filter((agent) => agent.agent_type === "npc").length} confirmed-person Agent{state.agents.filter((agent) => agent.agent_type === "npc").length === 1 ? "" : "s"} support this Graph.</p></SurfaceCard></section>
    {state.notice ? <Notice notice={state.notice} reload={() => void run(() => controller.recover(state.seed?.id))} /> : null}
    {!graph ? <EmptyState tone="accent" title="No Graph snapshot has been saved" description="Generate one server-controlled, read-only Graph from this eligible Agent snapshot. The request contains only the saved scenario selector and a new idempotency key." action={<Button loading={state.pendingGeneration} disabled={!controller.canGenerate} onClick={() => void run(() => controller.generate())} className="!w-auto px-4 py-3" loadingLabel="Generating saved Graph">Generate read-only Graph</Button>} /> : <GraphLedger state={state} />}
    {graph && !locked ? <SurfaceCard emphasis="dark" className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-white/60">Snapshot review</p><h2 className="mt-1 text-lg font-semibold text-white">Lock this complete Graph deliberately.</h2><p className="mt-1 max-w-xl text-sm leading-6 text-white/65">Locking is irreversible for this saved snapshot. To change relationships later, update upstream facts and create a new Graph through the controlled server flow.</p></div><div className="flex shrink-0 flex-wrap gap-3"><Button variant="ghostOnDark" loading={state.pendingGeneration} disabled={!controller.canGenerate} onClick={() => void run(() => controller.generate())} className="!w-auto px-4 py-3" loadingLabel="Generating saved Graph">Generate new version</Button><Button variant="onDark" loading={state.pendingLock} disabled={!controller.canLock} onClick={() => void run(() => controller.lock())} className="!w-auto px-4 py-3" loadingLabel="Locking Graph">Lock Graph snapshot</Button></div></SurfaceCard> : null}
    {locked ? <SurfaceCard emphasis="dark" className="space-y-6 p-5 sm:p-6"><div><h2 className="text-lg font-semibold text-white">关系图已锁定，可配置本次运行。</h2><p className="mt-2 max-w-prose text-sm leading-6 text-white/75">关系权重由服务器生成并保持只读。人物行动与条件回应仅进入新运行，不改变原关系图。</p></div><FormalRunStarter graphId={graph.id} /><ButtonLink href={`/app/new/people?seed_id=${state.seed?.id ?? ""}`} variant="ghostOnDark" className="!w-auto px-4 py-3">补充人物事实</ButtonLink></SurfaceCard> : null}
  </section>;
}

function GraphLedger({ state }: { state: FormalGraphState }) {
  const graph = state.graph;
  if (!graph) return null;
  const lockedAt = graph.locked_at ? new Date(graph.locked_at).toLocaleString() : null;
  return <><FormalRelationMap key={graph.id} model={snapshotRelationMap(state)} /><GraphSnapshotLedger state={state} lockedAt={lockedAt} /></>;
}
function GraphSnapshotLedger({ state, lockedAt }: { state: FormalGraphState; lockedAt: string | null }) {
  const graph = state.graph;
  if (!graph) return null;
  return <section><div className="flex flex-col gap-3 border-b border-[var(--mf-border)] pb-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Read-only Graph snapshot</p><h2 className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">Server-derived relationship ledger</h2><p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">Every displayed weight and evidence reference is the safe server projection. No relationship editing controls exist.</p></div><div className="flex flex-wrap gap-2"><StatusPill tone={graph.graph_locked ? "locked" : "planned"}>{graph.graph_locked ? "Locked" : "Review required"}</StatusPill><StatusPill tone="ready">{graph.safety_level}</StatusPill></div></div><div className="mt-5 grid gap-3 sm:grid-cols-3"><Metric label="Agents" value={state.agents.length} /><Metric label="Relation edges" value={state.edges.length} /><Metric label="Evidence refs" value={state.edges.reduce((sum, edge) => sum + edge.evidence_refs.length, 0)} /></div>{lockedAt ? <p className="mt-4 text-sm text-[var(--text-secondary)]">Locked at {lockedAt}</p> : null}<div className="mt-5 grid gap-4 lg:grid-cols-2">{state.edges.map((edge) => <EdgeCard key={edge.id} edge={edge} state={state} />)}</div></section>;
}
function EdgeCard({ edge, state }: { edge: FormalGraphEdge; state: FormalGraphState }) {
  const from = state.agents.find((agent) => agent.id === edge.from_agent_id)?.display_name ?? "Saved Agent";
  const to = state.agents.find((agent) => agent.id === edge.to_agent_id)?.display_name ?? "Saved Agent";
  return <SurfaceCard className="min-w-0 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">{edge.relationship_type === "participant" ? "本次参与者" : edge.relationship_type+" relation"}</p><h3 className="mt-1 break-words text-xl font-semibold text-[var(--text-primary)]">{from} <span className="text-[var(--text-secondary)]">→</span> {to}</h3></div><StatusPill tone="ready">{edge.relationship_type === "participant" ? "已确认参与" : edge.confidence+"% confidence"}</StatusPill></div><dl className="mt-5 grid gap-3 border-t border-[var(--mf-border)] pt-4 sm:grid-cols-2">{edge.relationship_type === "participant" ? <div><dt>关系强弱</dt><dd>尚未建模</dd></div> : Object.entries(edge.weights).map(([name, value]) => <div key={name}><dt className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-secondary)]">{name.replaceAll("_", " ")}</dt><dd className="mt-1 text-lg font-semibold text-[var(--text-primary)]">{value}</dd></div>)}</dl><div className="mt-4 border-t border-[var(--mf-border)] pt-4"><h4 className="text-sm font-semibold">证据来源摘要</h4><GraphEvidenceSummary references={edge.evidence_refs} /></div></SurfaceCard>;
}
function Metric({ label, value }: { label: string; value: number }) { return <div className="border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] p-4"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-secondary)]">{label}</p><p className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">{value}</p></div>; }
function Notice({ notice, reload }: { notice: string; reload: () => void }) { const canReload = notice.includes("Reload the Graph ledger") || notice.includes("no longer available") || notice.includes("already locked"); return <div role="status" className="flex flex-col gap-3 border border-[#d49b4a]/30 bg-[var(--mf-surface-soft)] p-4 text-sm leading-6 text-[var(--evidence-gold)] sm:flex-row sm:items-center sm:justify-between"><p>{notice}</p>{canReload ? <Button variant="ghost" onClick={reload} className="!w-auto shrink-0 px-3 py-2">Reload Graph ledger</Button> : null}</div>; }
