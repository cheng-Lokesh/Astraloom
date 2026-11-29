"use client";

import { useId, useState } from "react";
import { Button, Select } from "@/components/ui-foundation";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import type { FormalOutcomeProjection } from "@/lib/formal-sandbox/outcomes/contracts";
import { formalRunWatchpointsSchema, type FormalWatchpoint, type FormalWatchpointReview } from "@/lib/formal-sandbox/outcomes/watchpoint-contracts";

const statuses = { unknown: "未知", consistent: "与这项条件一致", needs_review: "这项前提需要复核" };
const assessments = { recorded_condition: "已记录条件", resource_guard: "资源行动前提", response_assumption: "可见回应假设" };
const reasons: Record<FormalWatchpointReview["reason"], string> = {
  observation_incomplete: "本条记录仍有未知项目，不能用其他记录补齐。", scope_unconfirmed: "实际对象或资源范围尚未确认。", time_unconfirmed: "实际发生时间尚未确认。", request_unconfirmed: "对应的本人询问尚未确认。", response_source_unconfirmed: "回应的直接可见来源尚未确认。", actual_order_invalid: "本条实际记录的先后顺序不符合该前提，需要核对。", resource_time_mismatch: "资源数值与行动时间尚不能对应。", condition_matches: "本条实际观察与这项冻结条件相符。", condition_differs: "本条实际观察与这项冻结条件不同。", resource_guard_satisfied: "本条记录的行动前资源数值满足冻结的资源前提。", resource_guard_not_satisfied: "本条记录的行动前资源数值不满足冻结的资源前提；仅提示复核这项前提。", visible_response_matches: "本条直接可见回应与原先的回应假设相符。", visible_response_differs: "本条直接可见回应与原先的回应假设不同；不能据此推断他人的内心或后续关系变化。",
};
const limitations = { historical_lock_not_recorded: "此历史运行未记录事前锁定标准。", frozen_criteria_not_recorded: "此运行未记录冻结的观察标准。", legacy_criteria_unsupported: "旧版观察标准暂不支持检查点复核。", no_supported_frozen_targets: "此运行没有当前支持的冻结检查点。", unsupported_guard_scope: "部分行动前提暂不支持复核。", other_action_kinds_not_covered: "本区只覆盖已支持的本人资源行动、询问与可见回应。" };
const ordinal = (key: string) => Number(key.slice(key.lastIndexOf("-") + 1));
function valueLabel(value: FormalWatchpoint["expected"][number]["value"]) {
  if (value === null) return "未知";
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "number") return String(value);
  return { positive: "积极", neutral: "中性", negative: "消极", planned: "计划中", active: "进行中", fulfilled: "已完成", cancelled: "已取消" }[value];
}
const dateLabel = (value: string) => new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export function RunWatchpoints({ outcomes, result, locked, onRecord }: { outcomes: FormalOutcomeProjection; result?: FormalSandboxResultProjection; locked: boolean; onRecord: (point: FormalWatchpoint) => void }) {
  const heading = useId();
  const [observationKey, setObservationKey] = useState("");
  const parsed = outcomes.watchpoints ? formalRunWatchpointsSchema.safeParse(outcomes.watchpoints) : null;
  const points = parsed?.success ? parsed.data : null;
  const invalid = outcomes.watchpoints && (!points || points.items.some(point => {
    const target = outcomes.targets.find(item => item.key === point.targetKey);
    return !target || !target.review?.groups.some(group => group.key === point.reviewGroupKey && point.conditionKeys.every(key => group.conditionKeys.includes(key))) || point.expected.some(item => !target.conditions.some(condition => condition.key === item.conditionKey));
  }));
  const selected = outcomes.history.find(item => item.key === observationKey);
  return <section aria-labelledby={heading} className="mb-7 min-w-0 break-words border-b border-[var(--mf-border)] pb-6">
    <h2 id={heading} className="text-xl font-semibold">观察检查点与冻结前提复核</h2>
    <p className="mt-2 max-w-prose text-sm leading-7">把当时冻结的观察标准与后来亲自看到的情况放在一起。每次记录独立核对；历史模拟与现实观察分别保留。</p>
    {invalid ? <p role="alert" className="mt-4 text-sm leading-7">检查点资料暂时无法核对，请重新读取观察记录。不会以缺失或不一致的资料生成复核结论。</p> : !points || points.status !== "available" ? <p className="mt-4 text-sm leading-7">{points?.status === "unsupported" ? "此运行的冻结标准暂不支持检查点复核。" : "此历史运行未记录可用的观察检查点。"}下方原有观察表单仍可使用，不会用当前资料补写过去。</p> : <>
      <p className="mt-3 max-w-prose text-sm leading-7">这里只核对本人行动、明确资源与直接可见回应，不判断整组情景是否发生。窗口未结束时整体仍为未知；局部差异只提示复核对应前提。</p>
      <label className="mt-4 block text-sm font-semibold">选择一条已保存的观察<Select aria-label="选择一条已保存的观察" value={selected?.key ?? ""} onChange={event => setObservationKey(event.target.value)} className="mt-2 min-h-11 w-full max-w-xl"><option value="">先查看冻结标准，尚未选择历史记录</option>{outcomes.history.map((item, index) => <option key={item.key} value={item.key}>记录 {index + 1} · {dateLabel(item.recordedAt)} · {item.evidenceSummary}</option>)}</Select></label>
      {selected ? <p role="status" className="mt-3 text-sm leading-7">本次只查看：{selected.evidenceSummary}。{selected.criteriaComparison.status === "unknown" ? "整体对照仍为未知。" : "整体对照以该条已保存记录为准。"}未记录项目保持未知，不借用其他记录或今天的资料。</p> : <p className="mt-3 text-sm text-[var(--text-secondary)]">选择记录后，显示同一条记录的实际值与局部前提复核；不会把历史值填入新表单。</p>}
      <ol className="mt-5 divide-y divide-[var(--mf-border)]">{points.items.map((point, index) => {
        const target = outcomes.targets.find(item => item.key === point.targetKey)!;
        const ownObservation = selected?.targetKey === point.targetKey ? selected : undefined;
        const reviews = ownObservation ? points.reviews.find(item => item.observationKey === ownObservation.key)?.items.filter(item => item.watchpointKey === point.key) ?? [] : [];
        const rule = result?.digitalLifeModel?.rules.find(item => item.key === point.simulation.ruleKey);
        const step = result?.steps.find(item => item.key === point.simulation.stepKey);
        const claims = result?.claims.filter(item => point.simulation.supportingClaimKeys.includes(item.key) && item.supportingStepKeys.includes(point.simulation.stepKey)) ?? [];
        return <li key={point.key} className="min-w-0 py-5">
          <h3 className="font-semibold">检查点 {index + 1} · {point.label}</h3>
          <p className="mt-2 text-sm leading-7">观察窗口：{dateLabel(point.observationWindow.startAt)} 至 {dateLabel(point.observationWindow.horizonEnd)}（北京时间）</p>
          <h4 className="mt-3 text-sm font-semibold">当时冻结的观察标准</h4>
          <ul className="mt-2 space-y-2 text-sm leading-7">{point.expected.map(expected => {
            const condition = target.conditions.find(item => item.key === expected.conditionKey)!;
            const actual = ownObservation?.observations.find(item => item.key === expected.conditionKey);
            return <li key={expected.conditionKey}><p>{condition.label}：{valueLabel(expected.value)}{expected.unit ? ` ${expected.unit}` : ""}</p>{condition.actorLabel || condition.resourceLabel ? <p className="text-[var(--text-secondary)]">{condition.actorLabel ? `具体对象：${condition.actorLabel}` : ""}{condition.resourceLabel ? ` · 资源：${condition.resourceLabel}` : ""}</p> : null}{ownObservation ? <p>本条实际观察：{valueLabel(actual?.value ?? null)}{actual?.value != null && expected.unit ? ` ${expected.unit}` : ""} · 实际时间：{actual?.occurredAt ? dateLabel(actual.occurredAt) : "未记录"}</p> : null}</li>;
          })}</ul>
          {point.premise ? <p className="mt-3 text-sm leading-7">冻结前提：{point.premise.kind === "resource_balance" ? `行动前资源${point.premise.comparison === "gte" ? "不少于" : "不多于"} ${point.premise.threshold} ${point.premise.unit}` : `对应本人询问后的直接可见回应为${valueLabel(point.premise.expectedSignal)}`}。</p> : null}
          <details className="mt-3"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2">查看对应模拟步骤与条件结论</summary><div className="space-y-2 pb-3 text-sm leading-7"><p>本人主路径 · 代表采样世界 {ordinal(point.simulation.sampleKey)} · 模拟步骤 {ordinal(point.simulation.stepKey)}{step ? `：${step.label}` : ""}</p>{point.simulation.ruleKey ? <p>冻结行动规则 {ordinal(point.simulation.ruleKey)}{rule ? `：${rule.evidenceSummary}` : "（规则说明未随此视图提供）"}</p> : <p>未记录独立的行动规则。</p>}{point.simulation.priorStepKeys.length ? <p>同采样的前序模拟步骤：{point.simulation.priorStepKeys.map(ordinal).join("、")}</p> : null}{claims.length ? claims.map(claim => <p key={claim.key}>关联条件结论 {ordinal(claim.key)} · 此结论引用本步骤；请在原结果中核对结论内容。</p>) : <p>{point.simulation.supportingClaimKeys.length ? `关联本次条件结论 ${point.simulation.supportingClaimKeys.map(ordinal).join("、")}；结论内容请在原结果中核对。` : "未记录支持的条件结论。"}</p>}<p>以上为模拟依据，不是现实发生的证明；策略路径不使用这些主路径观察。</p></div></details>
          {selected ? <section aria-label={`检查点 ${index + 1} 的局部前提复核`} className="mt-3 text-sm leading-7"><h4 className="font-semibold">本条观察的局部前提复核</h4>{!ownObservation ? <p>所选记录属于另一个观察目标，此检查点保持未知。</p> : reviews.length ? reviews.map(review => <p key={review.assessmentKind} className="mt-2">{assessments[review.assessmentKind]} · {statuses[review.status]}：{reasons[review.reason]}{review.affectedStepKeys.length ? ` 对应模拟步骤 ${review.affectedStepKeys.map(ordinal).join("、")}。` : ""}</p>) : <p>未知：该条记录没有可核对的局部前提结果。</p>}</section> : null}
          <Button variant="ghostOnDark" disabled={locked} onClick={() => onRecord(point)} className="!w-auto mt-3 px-4 py-3">记录这项实际情况<span className="sr-only"> · 检查点 {index + 1}</span></Button>
        </li>;
      })}</ol>
    </>}
    {points?.coverageLimitations.length ? <ul className="mt-3 space-y-1 text-sm leading-7 text-[var(--text-secondary)]">{points.coverageLimitations.map(item => <li key={item}>{limitations[item]}</li>)}</ul> : null}
  </section>;
}
