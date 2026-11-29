"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui-foundation";
import { createFormalSandboxClient, type FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import type { HistoryRun } from "./archive-history-client";
import { comparisonText } from "./history-comparison-model";
import { historyHorizonLabel, historyTimeLabel } from "./history-filters";

type PreviewState = { phase: "loading" } | { phase: "error" } | { phase: "ready"; projection: FormalSandboxResultProjection };

export function HistoryPreview({ run, onClose }: { run: HistoryRun; onClose: () => void }) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<PreviewState>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.showModal();
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    let active = true;
    void createFormalSandboxClient().result(run.id).then(response => {
      if (active) setState(response.ok ? { phase: "ready", projection: response.data.projection } : { phase: "error" });
    }).catch(() => { if (active) setState({ phase: "error" }); });
    return () => { active = false; };
  }, [run.id, attempt]);

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={`${titleId}-boundary`} onCancel={event => { event.preventDefault(); onClose(); }}
    className="fixed inset-0 m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-xl border border-white/15 bg-[var(--bg-deep-navy)] p-5 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/70 sm:m-auto sm:max-h-[85dvh] sm:w-[calc(100%-3rem)] sm:max-w-2xl sm:rounded-lg sm:p-7">
    <div className="flex items-start justify-between gap-4"><div><p className="text-xs text-[var(--text-muted)]">历史记录 · 快速预览</p><h2 id={titleId} className="mt-2 text-xl font-semibold">{historyHorizonLabel(run.time_horizon)}推演</h2></div><Button onClick={onClose} variant="secondary" className="!min-h-11 !w-auto !shrink-0 !px-3 !text-sm">关闭预览</Button></div>
    <p className="mt-3 text-xs leading-6 text-[var(--text-secondary)]">保存于 {historyTimeLabel(run)}（北京时间）</p>
    <p id={`${titleId}-boundary`} className="mt-3 text-xs leading-6 text-[var(--evidence-gold)]">只读取这一份历史结果。新的档案与观察不会替换当时的条件。</p>
    {state.phase === "loading" ? <p role="status" className="my-7 text-sm">正在读取这份历史结果…</p> : state.phase === "error" ? <div className="my-6"><p role="alert" className="text-sm leading-7">暂时无法读取这份结果。列表和已选记录仍保留。</p><Button onClick={() => { setState({ phase: "loading" }); setAttempt(value => value + 1); }} variant="secondary" className="mt-3 !min-h-11 !w-auto">重新读取预览</Button></div> : <HistoryPreviewContents projection={state.projection} />}
    <div className="mt-6 border-t border-white/10 pt-4"><ButtonLink href={`/app/simulation/result?run_id=${encodeURIComponent(run.id)}`} className="!min-h-11 !w-full !text-sm sm:!w-auto">打开完整结果与现实观察</ButtonLink><p className="mt-3 text-xs leading-6 text-[var(--text-muted)]">回访状态请进入这份结果核对；这里不把未读取的观察标为“待回访”。</p></div>
  </dialog>;
}

export function HistoryPreviewContents({ projection }: { projection: FormalSandboxResultProjection }) {
  const profile = projection.realityProfile;
  return <div className="mt-6 space-y-5 break-words">
    <section className="rounded-md bg-[var(--mf-surface-soft)] p-4"><h3 className="text-sm font-semibold">当时的现实资料</h3>
      {profile.status === "frozen" ? <><p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">冻结版本 {profile.revision} · 事实 {profile.facts.length} 项 · 假设 {profile.assumptions.length} 项 · 未知 {profile.unknowns.length} 项</p>
        {([{ label: "事实", items: profile.facts }, { label: "假设", items: profile.assumptions }] as const).map(group => <ul key={group.label} className="mt-3 space-y-3">{group.items.slice(0, 2).map(item => <li key={item.key} className="text-sm leading-7"><span className="text-xs text-[var(--evidence-gold)]">{group.label} · </span>{comparisonText(item.label)}：{comparisonText(item.statement)}<p className="text-xs leading-6 text-[var(--text-muted)]">依据：{comparisonText(item.evidenceSummary)}</p></li>)}</ul>)}
        {profile.unknowns.length ? <p className="mt-3 text-xs leading-6 text-[var(--text-muted)]">明确未知：{profile.unknowns.slice(0, 3).map(item => comparisonText(item.label)).join("、")}{profile.unknowns.length > 3 ? "等" : ""}</p> : null}
        <p className="mt-3 text-xs leading-6 text-[var(--text-muted)]">预览各展示至多两项事实和假设；完整依据保留在原结果中。</p></> : <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">这份历史未记录现实资料快照，不会用当前档案补回。</p>}
    </section>
    <section><h3 className="text-sm font-semibold">条件性结论</h3>{projection.claims.length ? <ul className="mt-3 space-y-3">{projection.claims.slice(0, 2).map(claim => <li key={claim.key} className="rounded-md border border-white/10 p-4"><p className="text-sm leading-7">{comparisonText(claim.statement)}</p><p className="mt-2 text-xs leading-6 text-[var(--text-secondary)]">{comparisonText(claim.uncertainty)}</p></li>)}</ul> : <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">没有可展示的条件性结论。</p>}<p className="mt-3 text-xs leading-6 text-[var(--text-muted)]">共 {projection.steps.length} 个模拟步骤、{projection.claims.length} 项条件性结论。模拟记录不代表现实已经发生。</p></section>
  </div>;
}
