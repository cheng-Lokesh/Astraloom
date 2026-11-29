"use client";
import { useState } from "react";
import { listRealityProfileEntries } from "@/lib/reality-profile/profile";
import { lifeClimateB3Domains as lifeModelDomainKeys } from "@/lib/life-climate/b3/contracts";
import type { B3Record } from "./http";
import { control, Field } from "./rule-editor";
import { Button } from "@/components/ui-foundation";
import { ForkWorkbench } from "@/components/scenario-fork/fork-workbench";
import { longForkParent } from "@/components/scenario-fork/fork-adapters";
const lifeModelDomainLabels = { identity: "身份结构", career: "职业结构", wealth: "财富结构", relationships: "关系生态", environment: "城市与生活环境", lifeStage: "人生阶段" };
const readableValue = (value: string | number | null) => value === "conditions_met" ? "所声明条件已满足" : value === "unknown" ? "未知" : value === "constrained" ? "受限" : value ?? "未知";

const names: Record<string, string> = { known: "有明确数量", unknown: "未知", constrained: "受限", satisfied: "符合已声明限制", fulfilled: "已按条件计入", unfunded: "资源不足，义务未满足", not_applicable: "本阶段不适用", conditions_met: "所声明条件已满足", before_deadline: "阶段位于原截止时间之前", deadline_inside_stage: "截止时间落在阶段内，阶段内可行性未知", deadline_passed: "原截止时间已过", narrowed_stage_limit: "用户声明的更严格阶段限制", fact: "已保存事实", assumption: "假设", inflow_assumption: "补给假设", outflow_obligation: "支出义务" };
export function B3Result({ record }: { record: B3Record }) {
  const result = record.result;
  const [selected, setSelected] = useState(result.paths[0].id);
  const [view, setView] = useState<"stages" | "resources" | "evidence" | "source">("stages");
  const [returnPoint, setReturnPoint] = useState<{ element: HTMLAnchorElement; y: number; view: typeof view } | null>(null);
  const path = result.paths.find(item => item.id === selected) ?? result.paths[0];
  const sourceEntries = listRealityProfileEntries(result.sourceSnapshot.view.profile);
  const sourceLabel = (ref: string) => sourceEntries.find(item => item.key === ref)?.label ?? result.sourceSnapshot.view.profile.worldInputs.resources.find(item => `worldInputs.resources.${item.key}` === ref)?.label ?? result.sourceSnapshot.view.profile.worldInputs.constraints.find(item => `worldInputs.constraints.${item.key}` === ref)?.label ?? "已冻结资料";
  const eventAnchor = (eventId: string) => `b3-${record.id}-${path.id}-${eventId}`;
  const ruleLabel = (ruleId: string) => [...result.requestSnapshot.model.commonRules, ...result.requestSnapshot.model.alternatives.flatMap(item => item.rules)].find(item => item.id === ruleId)?.label ?? "已声明条件";
  const relevantEvents = result.events.filter(item => item.pathId === path.id);
  const stageAnchor = (index: number) => `b3-stage-${record.id}-${path.id}-${index}`;
  function revealEvent(id: string, element: HTMLAnchorElement) {
    if (!relevantEvents.some(event => event.id === id)) return;
    setReturnPoint(current => current ?? { element, y: window.scrollY, view });
    setView("stages");
    window.requestAnimationFrame(() => {
      const target = document.getElementById(eventAnchor(id));
      const details = target?.closest("details");
      if (details) details.open = true;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }
  function returnToEvidence() {
    if (!returnPoint) return;
    const point = returnPoint;
    setView(point.view); setReturnPoint(null);
    window.requestAnimationFrame(() => {
      point.element.focus({ preventScroll: true });
      window.scrollTo({ top: point.y, behavior: "instant" });
    });
  }
  return <section aria-label="已保存的多领域对照" className="space-y-6 border-t border-white/15 py-7">
    <h2 className="text-2xl font-semibold">{result.report.headline}</h2>
    <p className="max-w-prose text-sm leading-7">{result.report.summary}</p>
    <p className="max-w-prose text-sm leading-7 text-[var(--text-secondary)]">这是当时冻结资料与明确条件的历史对照；不会用今天的资料补写。条件满足只表示模拟前提满足，不代表录用、收入或现实结果，没有唯一推荐路径。</p>
    <Field label="查看结果路径"><select aria-label="查看结果路径" className={control} value={path.id} onChange={event => { setSelected(event.target.value); setReturnPoint(null); }}>{result.paths.map(item => <option key={item.id} value={item.id}>{item.id === "baseline" ? "不增加新变化条件的对照" : item.label}</option>)}</select></Field>
    <nav aria-label="结果内容" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {([{ key: "stages", label: "路径与阶段" }, { key: "resources", label: "资源对照" }, { key: "evidence", label: "事件依据" }, { key: "source", label: "冻结来源" }] as const).map(item => <Button key={item.key} type="button" variant={view === item.key ? "accent" : "secondary"} aria-pressed={view === item.key} className="min-h-11 whitespace-normal px-3 py-3" onClick={() => setView(item.key)}>{item.label}</Button>)}
    </nav>
    <section hidden={view !== "stages"} aria-label="路径阶段详情" className="space-y-4">
    {returnPoint && <Button type="button" variant="secondary" onClick={returnToEvidence}>返回刚才的依据位置</Button>}
    <nav aria-label="跳到结果阶段" className="flex flex-wrap gap-2">{path.stages.map(stage => <Button key={stage.stageIndex} type="button" variant="secondary" onClick={() => {
      const target = document.getElementById(stageAnchor(stage.stageIndex)) as HTMLDetailsElement | null;
      if (target) { target.open = true; target.querySelector("summary")?.focus({ preventScroll: true }); target.scrollIntoView({ block: "start", behavior: "instant" }); }
    }}>{stage.label}</Button>)}</nav>
    {path.stages.map(stage => <details id={stageAnchor(stage.stageIndex)} key={stage.stageIndex} className="border-y border-white/10 py-5" open={stage.stageIndex === 1}>
      <summary className="min-h-11 cursor-pointer py-2 text-xl font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--evidence-gold)]">{stage.label} · 六域全貌与条件轨迹</summary>
      <div className="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">{lifeModelDomainKeys.map(key => <div key={key}><h3 className="font-semibold">{lifeModelDomainLabels[key]}</h3>{stage.lifeModelDomains[key].map((field, index) => <p key={index} className="mt-2 text-sm leading-7">{field.classification === "unknown" ? "明确未知" : field.value} <span className="text-[var(--text-secondary)]">（{names[field.classification]}）</span></p>)}</div>)}</div>
      <h3 className="mt-6 font-semibold">背景、压力与环境情景</h3>{stage.contextStates.map(item => <p key={item.sourceEntryKey} className="mt-2 text-sm leading-7">{item.label}：{item.value ?? "明确未知"}（{item.source === "simulation_condition" ? "本路径明确条件" : "当时冻结资料"}；{names[item.classification]}）</p>)}
      <h3 className="mt-6 font-semibold">资源存量</h3>{stage.resources.length ? stage.resources.map(item => <p key={item.id} className="mt-2 text-sm leading-7">{item.label}：{item.balance ?? "未知"} {item.unit} · {names[item.status]}{item.shortfall !== null ? `；短缺 ${item.shortfall} ${item.unit}` : ""}</p>) : <p className="mt-2 text-sm">未声明数值资源，不推断收入或再生。</p>}
      <h3 className="mt-6 font-semibold">原有期限与约束</h3>{stage.constraints.length ? stage.constraints.map(item => <p key={item.constraintKey} className="mt-2 text-sm leading-7">{item.label} · {item.resourceLabel}：{names[item.status]}；{names[item.reason]}</p>) : <p className="mt-2 text-sm">没有已声明的时间限制，不代表现实不存在限制。</p>}
      <h3 className="mt-6 font-semibold">补给与义务</h3>{stage.obligations.length ? stage.obligations.map((item, i) => <p key={i} className="mt-2 text-sm leading-7">{ruleLabel(item.ruleId)} · {item.resourceLabel} · {names[item.kind]}：{names[item.status]}；声明 {item.requestedAmount ?? "未知"}，计入 {item.paidAmount ?? "未知"}，短缺 {item.shortfall ?? "未知"}</p>) : <p className="mt-2 text-sm">本阶段无已声明的补给或支出义务。</p>}
      {stage.investments.map(item => <p key={item.id} className="mt-3 text-sm">累计投入：{item.amount ?? "未知"} {item.unit}（{names[item.status]}）</p>)}
      {stage.transitions.map(item => <p key={item.ruleId} className="mt-3 text-sm">{ruleLabel(item.ruleId)}：{names[item.status]}。这是条件核对，不是现实结果。</p>)}
      <h3 className="mt-6 font-semibold">本阶段实际模拟事件</h3>{relevantEvents.filter(item => item.stageIndex === stage.stageIndex).map((event, index) => <article tabIndex={-1} id={eventAnchor(event.id)} key={event.id} className="mt-4 scroll-mt-48 border-t border-white/10 pt-4"><h4 className="font-medium">事件 {index + 1} · {ruleLabel(event.ruleId)}</h4><p className="mt-2 text-sm leading-7">{event.summary}</p><p className="mt-2 text-sm text-[var(--text-secondary)]">资料来源：{event.sourceRefs.map(sourceLabel).join("、") || "已声明的模拟条件"}；假设：{event.assumptionRefs.map(ref => result.requestSnapshot.model.assumptions.find(item => item.id === ref)?.label ?? "已确认假设").join("、")}</p>{event.before.map((item, i) => <p key={`b${i}`} className="mt-1 text-sm">之前 · {item.label}：{readableValue(item.value)}</p>)}{event.after.map((item, i) => <p key={`a${i}`} className="mt-1 text-sm">之后 · {item.label}：{readableValue(item.value)}</p>)}{event.causalEventIds.filter(id => relevantEvents.some(item => item.id === id && item.sequence < event.sequence)).map((id, i) => <a key={id} className="mt-2 mr-4 inline-block min-h-11 py-2 text-sm underline focus-visible:outline focus-visible:outline-2" href={`#${eventAnchor(id)}`} onClick={event => { event.preventDefault(); revealEvent(id, event.currentTarget); }}>查看同一路径前置事件 {i + 1}</a>)}</article>)}</details>)}
    </section>
    <section hidden={view !== "resources"} aria-label="资源差异对照" className="space-y-4">
    <p className="text-sm leading-7 text-[var(--text-secondary)]">固定对照始终是不增加新变化条件的路径。按相同阶段、相同资源单位查看差异，未知不会补成零。</p>
    <h3 className="text-xl font-semibold">相对对照的资源差异</h3><div className="overflow-x-auto"><table className="w-full min-w-0 text-left text-sm"><thead><tr><th className="p-2">选择 / 阶段</th><th className="p-2">资源</th><th className="p-2">差异</th></tr></thead><tbody>{result.comparisons.filter(item => path.id === "baseline" || item.alternativePathId === path.id).flatMap(item => item.resourceDifferences.map(diff => <tr key={`${item.alternativePathId}-${item.stageIndex}-${diff.resourceId}`}><td className="p-2">{result.paths.find(p => p.id === item.alternativePathId)?.label} · {item.stageIndex}</td><td className="p-2">{result.requestSnapshot.model.resources.find(resource => resource.id === diff.resourceId)?.label}</td><td className="p-2">{diff.difference ?? "未知"} {result.requestSnapshot.model.resources.find(resource => resource.id === diff.resourceId)?.unit}（{names[diff.status]}）</td></tr>))}</tbody></table></div>
    </section>
    <section hidden={view !== "evidence"} aria-label="条件与事件依据" className="space-y-4">
    <h3 className="text-xl font-semibold">有事件依据的说明</h3>{result.claims.filter(item => item.pathId === path.id).map(item => <div key={item.id} className="border-t border-white/10 pt-4"><p className="text-sm leading-7">{item.summary}</p><p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">{item.uncertainty}</p>{item.evidenceEventIds.filter(id => relevantEvents.some(event => event.id === id)).map((id, i) => <a key={id} className="mr-4 inline-block min-h-11 py-2 text-sm underline" href={`#${eventAnchor(id)}`} onClick={event => { event.preventDefault(); revealEvent(id, event.currentTarget); }}>查看依据事件 {i + 1}</a>)}</div>)}
    <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-[var(--text-secondary)]">{result.report.limitations.map(value => <li key={value}>{value}</li>)}</ul>
    </section>
    <section hidden={view !== "source"} aria-label="冻结来源与独立参考" className="space-y-4">
    <h3 className="text-xl font-semibold">这次结果使用的冻结来源</h3>
    <p className="text-sm leading-7 text-[var(--text-secondary)]">资料版本 {result.sourceSnapshot.view.profile.revision}。现实来源、明确假设和模拟事件分别保留；当前档案的改动不会覆盖这里。</p>
    {sourceEntries.map(item => <div key={item.key} className="rounded-md border border-[var(--mf-border)] bg-[var(--mf-surface-soft)] p-4"><h4 className="font-semibold">{item.label}</h4><p className="mt-2 text-sm leading-7">{item.field.classification === "unknown" ? "明确未知" : item.field.value}（{names[item.field.classification]}）</p><p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">来源摘要：{item.field.evidenceSummary || "尚未提供"}</p></div>)}
    <details className="border-y border-white/10 py-5"><summary className="min-h-11 cursor-pointer font-semibold">独立象征参考镜头</summary><p className="my-3 text-sm leading-7">这是单独授权的非因果解释，不改变路径、事件、说明或任何资源数量；不是精确事件预言。</p>{result.symbolicAttachment ? result.symbolicAttachment.series.map(item => <div key={item.stageIndex} className="mt-4"><h4 className="font-semibold">第 {item.stageIndex} 阶段</h4>{item.status === "unknown" ? <p className="text-sm">未知：{item.reason}</p> : <><p className="mt-2 text-sm">粗期参考：{item.frame.referencePeriod.key}</p>{item.frame.dimensions.map(dimension => <p key={dimension.key} className="mt-2 text-sm leading-7">{dimension.label}：{dimension.value}。{dimension.summary}</p>)}{item.limitations.map(value => <p key={value} className="mt-2 text-sm text-[var(--text-secondary)]">{value}</p>)}</>}</div>) : <p className="text-sm">未授权或没有可用来源，保持未知。</p>}</details>
    </section>
    <details className="rounded-md border border-[var(--mf-border)] p-5"><summary className="min-h-11 cursor-pointer py-3 font-semibold">从当前长期路径准备分支条件</summary><ForkWorkbench key={`${record.id}-${path.id}`} parent={longForkParent(record, path.id)} /></details>
  </section>;
}
