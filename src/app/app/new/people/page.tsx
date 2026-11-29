"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { AccountExplorationPage } from "@/components/account-exploration";
import { FormalSeedSelector } from "@/components/formal-seed-selector";
import { EvidenceDrawerShell } from "@/components/formal-sandbox/evidence-detail-drawer";
import { StatusPill } from "@/components/status-pill";
import { Button, ButtonLink, EmptyState, SurfaceCard } from "@/components/ui-foundation";
import { FormalPeopleController, type FormalPeopleAction, type FormalPeopleState, type FormalPerson } from "@/lib/people/formal-people-client";

function makeController() {
  return new FormalPeopleController({
    fetcher: (input, init) => fetch(input, init),
    newId: () => crypto.randomUUID(),
  });
}

const archived = (person: FormalPerson) => person.status === "deleted" || person.status === "merged";
const review = (person: FormalPerson) => person.status === "candidate" || person.status === "needs_confirmation";
const statusTone = (status: FormalPerson["status"]) =>
  status === "confirmed" ? "ready" : archived({ status } as FormalPerson) ? "neutral" : "planned";
const statusLabel = (status: FormalPerson["status"]) => ({
  candidate: "Candidate", needs_confirmation: "Needs review", confirmed: "Confirmed", deleted: "Deleted", merged: "Merged",
})[status];

export default function PeoplePage() {
  const [controller] = useState(makeController);
  const [state, setState] = useState<FormalPeopleState>(() => controller.state);
  const [requestedSeedId, setRequestedSeedId] = useState<string | undefined>(() =>
    typeof window === "undefined" ? undefined : new URLSearchParams(window.location.search).get("seed_id") ?? undefined,
  );
  const sync = useCallback(() => setState({ ...controller.state, people: [...controller.state.people] }), [controller]);
  const run = async (work: () => Promise<boolean | void>) => { const task = work(); sync(); const result = await task; sync(); return result === true; };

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

  if (!requestedSeedId) return <AccountExplorationPage mode="people" />;
  if (state.phase === "loading") return <AppShell><Loading /></AppShell>;

  return (
    <AppShell>
      <section aria-labelledby="people-title" className="mx-auto max-w-6xl py-6 sm:py-10">
        <a href="#people-ledger" className="sr-only rounded bg-[#11150f] px-4 py-3 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to saved people</a>
        <header className="border-b border-[var(--mf-border)] pb-6">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Step 2 · Key People</p>
          <h1 id="people-title" className="mt-2 text-3xl font-semibold leading-tight text-[var(--text-primary)]">与这个决定有关的人</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">Recovered from your submitted Seed and saved to this account. Review evidence and confidence before continuing to Agents.</p>
          <ButtonLink href="/app/new/intake" variant="ghost" className="!w-auto mt-4 px-4 py-3">Back to intake</ButtonLink>
        </header>
        {state.phase === "unauthenticated" ? <EmptyState className="mt-8" tone="warning" title="Sign in to recover saved people" description="This page shows only Key People saved to your account." action={<ButtonLink href="/login" className="!w-auto px-4 py-3">Go to login</ButtonLink>} /> : null}
        {state.phase === "no_seed" ? <EmptyState className="mt-8" title="No submitted scenario yet" description="Confirm a formal scenario in intake before extracting Key People." action={<ButtonLink href="/app/new/intake" className="!w-auto px-4 py-3">Go to intake</ButtonLink>} /> : null}
        {state.phase === "failure" ? <EmptyState className="mt-8" tone="warning" title="Saved people could not be recovered" description={state.notice ?? "Please try again."} action={<Button onClick={() => void run(() => controller.recover(requestedSeedId))} className="!w-auto px-4 py-3">Reload saved people</Button>} /> : null}
        {state.phase === "ready" ? <Ledger state={state} controller={controller} run={run} seeds={controller.availableSeeds} selectSeed={selectSeed} /> : null}
      </section>
    </AppShell>
  );
}

function Loading() {
  return <div className="mx-auto max-w-6xl py-10"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Recovering account ledger</p><p className="mt-2 text-sm text-[var(--text-secondary)]">Loading your latest submitted scenario and saved Key People.</p></div>;
}

function Ledger({ state, controller, run, seeds, selectSeed }: { state: FormalPeopleState; controller: FormalPeopleController; run: (work: () => Promise<boolean | void>) => Promise<boolean>; seeds: typeof controller.availableSeeds; selectSeed: (seedId: string) => void }) {
  const groups = [
    ["Needs review", "Candidates remain provisional until you confirm them.", state.people.filter(review)],
    ["Confirmed for the next step", "These saved people can inform the Agent Profile stage.", state.people.filter((person) => person.status === "confirmed")],
    ["Removed or merged", "These saved outcomes cannot be restored from this page.", state.people.filter(archived)],
  ] as const;
  const confirmed = groups[1][2];
  return <div id="people-ledger" className="mt-8 space-y-8">
    <div className="flex flex-col gap-4 border-b border-[var(--mf-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Submitted scenario</p><p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">Recovered submitted scenario</p><p className="mt-1 text-sm text-[var(--text-secondary)]">Scenario text stays private; this page shows its saved Key People ledger only.</p><FormalSeedSelector seeds={seeds} selectedSeedId={state.seed?.id ?? ""} onSelect={selectSeed} /></div>
      <Button variant="secondary" loading={state.pendingAction === "extract"} disabled={state.pendingAction !== null} onClick={() => void run(() => controller.extract())} className="!w-auto shrink-0 px-4 py-3">{state.people.length ? "Refresh candidates" : "Extract Key People"}</Button>
    </div>
    {state.notice ? <Notice notice={state.notice} reload={() => void run(() => controller.recover(state.seed?.id))} /> : null}
    {!state.people.length ? <EmptyState tone="accent" title="No saved Key People yet" description="Extract candidates from this submitted scenario, then review only what the server returns." action={<Button onClick={() => void run(() => controller.extract())} className="!w-auto px-4 py-3">Extract Key People</Button>} /> : null}
    {groups.map(([title, description, people]) => people.length ? <section key={title}><div className="mb-3 flex items-end justify-between"><div><h2 className="text-xl font-semibold text-[var(--text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p></div><span className="font-mono text-sm text-[var(--text-secondary)]">{people.length}</span></div><div className="space-y-3">{people.map((person) => <PersonCard key={person.id} person={person} people={state.people} pending={state.pendingAction} action={(value) => run(() => controller.mutate(value))} />)}</div></section> : null)}
    <Supplement disabled={state.pendingAction !== null} pending={state.pendingAction === "supplement"} action={(value) => run(() => controller.mutate(value))} />
    <SurfaceCard emphasis="dark" className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-white/60">Next step</p><h2 className="mt-1 text-lg font-semibold text-white">Continue with the saved people you confirmed.</h2><p className="mt-1 text-sm text-white/65">Agent generation remains a separate, deliberate stage.</p></div><ButtonLink href={`/app/new/agents?seed_id=${state.seed?.id ?? ""}`} variant={confirmed.length ? "onDark" : "ghostOnDark"} aria-disabled={!confirmed.length} onClick={(event) => { if (!confirmed.length) event.preventDefault(); }} className="!w-auto shrink-0 px-4 py-3">{confirmed.length ? "Continue to Agents" : "Confirm a person first"}</ButtonLink></SurfaceCard>
  </div>;
}

function Notice({ notice, reload }: { notice: string; reload: () => void }) {
  const needsReload = notice.includes("Reload saved people") || notice.includes("changed elsewhere");
  return <div role="status" className="flex flex-col gap-3 border border-[#d49b4a]/30 bg-[var(--mf-surface-soft)] p-4 text-sm text-[var(--evidence-gold)] sm:flex-row sm:items-center sm:justify-between"><p>{notice}</p>{needsReload ? <Button variant="ghost" onClick={reload} className="!w-auto px-3 py-2">Reload saved people</Button> : null}</div>;
}

function PersonCard({ person, people, pending, action }: { person: FormalPerson; people: FormalPerson[]; pending: FormalPeopleState["pendingAction"]; action: (value: FormalPeopleAction) => Promise<boolean> }) {
  const [name, setName] = useState(person.display_name);
  const [target, setTarget] = useState("");
  const [confirmation, setConfirmation] = useState<"merge" | "delete" | null>(null);
  const [confirmationError, setConfirmationError] = useState("");
  const disabled = pending !== null || archived(person);
  const targets = people.filter((candidate) => candidate.id !== person.id && !archived(candidate));
  async function confirmAction() {
    if (!confirmation || disabled) return;
    const ok = await action(confirmation === "delete" ? { type: "delete", person_id: person.id } : { type: "merge", source_person_id: person.id, target_person_id: target });
    if (ok) { setConfirmation(null); setConfirmationError(""); }
    else setConfirmationError("本次操作未完成，请核对页面提示后重试。原输入仍保留。");
  }
  const rename = (event: FormEvent) => { event.preventDefault(); if (name.trim() && name.trim() !== person.display_name) action({ type: "rename", person_id: person.id, display_name: name.trim() }); };
  return <article className="border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] p-4 transition-[opacity,transform] duration-120 ease-out sm:p-5"><div className="flex flex-col gap-3 sm:flex-row sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold text-[var(--text-primary)]">{person.display_name}</h3><StatusPill tone={statusTone(person.status)}>{statusLabel(person.status)}</StatusPill><span className="rounded-full border border-[#568262]/25 bg-[var(--mf-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--signal-cyan)]">Confidence {person.confidence}%</span></div><p className="mt-1 text-sm text-[var(--text-secondary)]">{person.relationship_to_user || "Relationship not yet specified"} · {person.role_type || "Role not yet specified"}</p></div>{review(person) ? <Button loading={pending === "confirm"} disabled={disabled} onClick={() => action({ type: "confirm", person_id: person.id })} className="!w-auto shrink-0 px-4 py-3">Confirm</Button> : null}</div>
    <RecordList title="Known evidence" values={person.known_evidence} empty="No saved evidence is available." /><RecordList title="Missing fields" values={person.missing_fields} empty="No missing fields recorded." />
    {!archived(person) ? <details className="mt-4 border-t border-[var(--mf-border)] pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[var(--signal-cyan)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#568262]">Review saved person details</summary><div className="mt-3 grid gap-4 border-t border-[var(--mf-border)] pt-4 lg:grid-cols-2"><form onSubmit={rename}><label className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-secondary)]" htmlFor={"rename-" + person.id}>Display name</label><div className="mt-2 flex flex-col gap-2 sm:flex-row"><input id={"rename-" + person.id} value={name} onChange={(event) => setName(event.target.value)} disabled={disabled} maxLength={120} className="mf-input min-h-11 min-w-0 flex-1" /><Button variant="secondary" type="submit" loading={pending === "rename"} disabled={disabled || name.trim() === person.display_name} className="!w-auto px-3 py-2">Save name</Button></div></form><div><label className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-secondary)]" htmlFor={"merge-" + person.id}>Merge duplicate into</label><div className="mt-2 flex flex-col gap-2 sm:flex-row"><select id={"merge-" + person.id} value={target} onChange={(event) => setTarget(event.target.value)} disabled={disabled || !targets.length} className="mf-input min-h-11 min-w-0 flex-1"><option value="">Choose a saved person</option>{targets.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.display_name}</option>)}</select><Button variant="secondary" loading={pending === "merge"} disabled={disabled || !target} onClick={() => { setConfirmationError(""); setConfirmation("merge"); }} className="!w-auto px-3 py-2">Merge</Button></div></div><div className="lg:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--mf-border)] pt-4"><p className="text-xs text-[var(--text-secondary)]">Delete and merge are saved decisions. They cannot be silently restored here.</p><Button variant="danger" loading={pending === "delete"} disabled={disabled} onClick={() => { setConfirmationError(""); setConfirmation("delete"); }} className="!w-auto px-3 py-2">Delete person</Button></div></div></details> : null}
    {confirmation ? <EvidenceDrawerShell heading={confirmation === "delete" ? "确认移除这位人物？" : "确认合并这两条人物记录？"} onClose={() => { if (!disabled) setConfirmation(null); }}>
      <p className="text-sm leading-7">{confirmation === "delete" ? `将移除“${person.display_name}”，后续生成不会继续采用这条人物记录。` : `将“${person.display_name}”合并到“${targets.find(item => item.id === target)?.display_name ?? "未选择人物"}”。请先确认两条记录确实属于同一人。`}</p>
      <p className="text-sm leading-7 text-[var(--text-secondary)]">这是保存到账户中的人物操作，本页不能直接撤销。已保存的历史快照仍保留当时的内容。</p>
      {confirmationError ? <p role="alert" className="text-sm leading-7 text-[var(--evidence-gold)]">{confirmationError}</p> : null}
      <div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={disabled} onClick={() => setConfirmation(null)}>取消，保留记录</Button><Button variant="danger" loading={disabled} disabled={disabled || confirmation === "merge" && !targets.some(item => item.id === target)} onClick={() => void confirmAction()}>{confirmation === "delete" ? "确认移除人物" : "确认合并人物"}</Button></div>
    </EvidenceDrawerShell> : null}
  </article>;
}

function RecordList({ title, values, empty }: { title: string; values: string[]; empty: string }) {
  return <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[var(--text-secondary)]">{title}</p>{values.length ? <ul className="mt-2 space-y-1 text-sm leading-6 text-[var(--text-primary)]">{values.map((value) => <li key={value}>— {value}</li>)}</ul> : <p className="mt-2 text-sm text-[var(--text-secondary)]">{empty}</p>}</div>;
}

function Supplement({ pending, disabled, action }: { pending: boolean; disabled: boolean; action: (value: FormalPeopleAction) => Promise<boolean> }) {
  const [name, setName] = useState(""); const [relationship, setRelationship] = useState(""); const [role, setRole] = useState(""); const [note, setNote] = useState("");
  const submit = async (event: FormEvent) => { event.preventDefault(); if (name.trim() && relationship.trim() && role.trim() && await action({ type: "supplement", display_name: name.trim(), relationship_to_user: relationship.trim(), role_type: role.trim(), ...(note.trim() ? { note: note.trim() } : {}) })) { setName(""); setRelationship(""); setRole(""); setNote(""); } };
  return <SurfaceCard className="p-5"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-secondary)]">Supplement</p><h2 className="mt-1 text-xl font-semibold text-[var(--text-primary)]">Add a missing person</h2><p className="mt-2 text-sm text-[var(--text-secondary)]">Add only a person you want considered in this saved scenario. This is not a local draft.</p><form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2"><Field label="Display name" value={name} setValue={setName} disabled={disabled} maxLength={120} required /><Field label="Relationship" value={relationship} setValue={setRelationship} disabled={disabled} maxLength={80} required /><Field label="Role" value={role} setValue={setRole} disabled={disabled} maxLength={80} required /><Field label="Short context (optional)" value={note} setValue={setNote} disabled={disabled} maxLength={1000} /><div className="sm:col-span-2"><Button type="submit" loading={pending} disabled={disabled} className="!w-auto px-4 py-3">Add saved person</Button></div></form></SurfaceCard>;
}

function Field({ label, value, setValue, disabled, maxLength, required = false }: { label: string; value: string; setValue: (value: string) => void; disabled: boolean; maxLength: number; required?: boolean }) {
  return <label className="text-sm font-semibold text-[var(--text-primary)]">{label}<input value={value} onChange={(event) => setValue(event.target.value)} disabled={disabled} maxLength={maxLength} required={required} className="mf-input mt-1 min-h-11 w-full" /></label>;
}
