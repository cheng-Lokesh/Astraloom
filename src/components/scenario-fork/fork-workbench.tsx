"use client";

import { useId, useRef, useState } from "react";
import { Button, ButtonLink, TextInput as Input, SurfaceCard } from "@/components/ui-foundation";
import { editForkDraft, forkIssue, initialForkDraft, type DemoPair, type ForkDraft, type ForkParent } from "./fork-view-state";
import { PairedComparison } from "./paired-comparison";

export function ForkWorkbench({ parent, demo }: { parent: ForkParent; demo?: (draft: ForkDraft) => DemoPair }) {
  const id = useId();
  const [draft, setDraft] = useState(() => initialForkDraft(parent));
  const [phase, setPhase] = useState<"edit" | "review" | "prepared" | "compare">("edit");
  const title = useRef<HTMLHeadingElement>(null);
  const field = parent.fields.find(item => item.key === draft.fieldKey);
  const issue = forkIssue(parent, draft);
  function go(next: typeof phase) { if (next === "edit") setDraft(current => ({ ...current, conditionConfirmed: false, scopeConfirmed: false })); setPhase(next); window.requestAnimationFrame(() => { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: "start" }); }); }
  function change(fieldKey: string, value: string) { setDraft(current => editForkDraft(current, { fieldKey, value })); }
  return <SurfaceCard className="my-6 min-w-0 space-y-5 !p-5">
    <header className="space-y-3"><p className="text-xs text-[var(--evidence-gold)]">{demo ? "独立示例 · 不连接账户" : "分支条件草稿 · 正式运行尚未接通"}</p><h2 ref={title} tabIndex={-1} className="scroll-mt-6 text-2xl font-semibold">{phase === "edit" ? "从同一个世界，改变一个条件" : phase === "review" ? "核对唯一改动，再准备对照" : phase === "prepared" ? "示例条件已准备" : "查看条件差异"}</h2><p className="text-sm leading-7 text-[var(--text-secondary)]">父条件：{parent.label} · {parent.windowLabel} · {parent.sourceLabel}</p></header>
    <details><summary className="min-h-11 cursor-pointer py-3 font-semibold">查看保持不变的条件</summary><ul className="list-disc space-y-2 pl-5 text-sm leading-7">{parent.preserved.map(item => <li key={item}>{item}</li>)}</ul></details>
    <div hidden={phase !== "edit"} className="space-y-4">
      {parent.fields.length ? <><label className="block text-sm font-semibold" htmlFor={`${id}-field`}>选择唯一改动的条件</label><select id={`${id}-field`} className="min-h-11 w-full rounded-md border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] p-3 text-sm" value={draft.fieldKey} onChange={event => { const next = parent.fields.find(item => item.key === event.target.value)!; change(next.key, next.value ?? ""); }}>{parent.fields.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select><p className="text-sm leading-7">原条件：{field?.value ?? "明确未知"} {field?.unit} · 假设</p><p className="text-sm leading-7 text-[var(--text-secondary)]">{field?.explanation}</p><label className="block text-sm font-semibold" htmlFor={`${id}-value`}>新的条件假设 {field?.unit}</label><Input id={`${id}-value`} maxLength={240} inputMode={field?.kind === "number" ? "decimal" : "text"} value={draft.value} onChange={event => change(draft.fieldKey, event.target.value)} /><p role="status" className="text-sm leading-7 text-[var(--evidence-gold)]">{issue ?? "只修改这一项，其余条件保持父快照。"}</p><Button disabled={Boolean(issue)} onClick={() => go("review")}>检查并确认差异</Button></> : <p className="text-sm leading-7">当前摘要没有提供可编辑的本人数量或环境条件。保留原结果，后续接通完整分支服务后再核对。</p>}
    </div>
    <div hidden={phase !== "review"} className="space-y-4">
      <div className="rounded-md border border-[var(--mf-border)] p-4"><h3 className="font-semibold">唯一改动 · {field?.label}</h3><p className="mt-3 text-sm leading-7">{field?.value ?? "未知"} → {draft.value} {field?.unit}</p></div>
      <label className="flex min-h-11 items-start gap-3 py-3 text-sm leading-7"><input type="checkbox" className="mt-1.5 h-5 w-5" checked={draft.conditionConfirmed} onChange={event => setDraft(current => ({ ...current, conditionConfirmed: event.target.checked }))} />我确认新旧条件都是模拟假设，不是现实核实结果</label>
      <label className="flex min-h-11 items-start gap-3 py-3 text-sm leading-7"><input type="checkbox" className="mt-1.5 h-5 w-5" checked={draft.scopeConfirmed} onChange={event => setDraft(current => ({ ...current, scopeConfirmed: event.target.checked }))} />我确认其余资源边界、人物与时间范围沿用父条件</label>
      <div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => go("edit")}>返回修改</Button><Button disabled={!demo || Boolean(issue) || !draft.conditionConfirmed || !draft.scopeConfirmed} onClick={() => go("prepared")}>{demo ? "准备演示对照" : "正式分支运行暂不可用"}</Button></div>
      {!demo ? <p className="text-sm leading-7 text-[var(--evidence-gold)]">成对运行服务尚未接通，不能从这里创建或保存正式分支。本页草稿仍保留，刷新后不会自动恢复。</p> : null}
    </div>
    {phase === "prepared" && demo ? <div className="space-y-4"><p className="text-sm leading-7">示例两侧使用相同时间、初始数量和边界。下面仅计算这项数量假设的算术差异，没有后台任务。</p><div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => go("edit")}>返回修改</Button><Button onClick={() => go("compare")}>查看演示计算结果</Button></div></div> : null}
    {phase === "compare" && demo ? <><PairedComparison pair={demo(draft)} /><Button variant="secondary" onClick={() => go("edit")}>返回修改条件</Button></> : null}
    {!demo ? <div className="border-t border-[var(--mf-border)] pt-4"><ButtonLink variant="secondary" href="/app/preview/fork">查看独立分支示例</ButtonLink><p className="mt-3 text-xs leading-6 text-[var(--text-secondary)]">示例不采用你的资料，也不会替代当前结果。</p></div> : null}
  </SurfaceCard>;
}
