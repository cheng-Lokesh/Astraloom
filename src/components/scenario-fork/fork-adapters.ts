import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import type { B3Record } from "@/components/life-climate/b3/http";
import type { ForkField, ForkParent } from "./fork-view-state";

export function formalForkParent(result: FormalSandboxResultProjection): ForkParent {
  const fields: ForkField[] = [];
  for (const [index, rule] of (result.digitalLifeModel?.rules ?? []).entries()) {
    if (rule.pathKey !== "main" || !result.digitalLifeModel?.agents.some(agent => agent.key === rule.actorKey && agent.role === "user_core")) continue;
    if (rule.operation.actionType === "allocate_resource") fields.push({ key: rule.key, label: `本人资源行动 ${index + 1} 的数量`, value: String(rule.operation.amount), unit: "数量 / 一次行动（单位待核对）", kind: "number", strictlyPositive: true, explanation: rule.evidenceSummary });
    if (rule.operation.actionType === "update_external_variable") fields.push({ key: rule.key, label: `环境条件 ${index + 1}`, value: rule.operation.value, unit: "", kind: "text", explanation: rule.evidenceSummary });
  }
  return { label: "当前已保存的本人主路径", windowLabel: "原运行窗口（本结果摘要未提供具体天数）", sourceLabel: result.realityProfile.status === "frozen" ? `冻结资料版本 ${result.realityProfile.revision}` : "此历史未记录资料版本", preserved: ["人物与关系来自原结果快照", "资源边界、原期限与其他规则保持原条件", "现实来源与本人观察不由分支修改"], fields };
}

export function longForkParent(record: B3Record, pathId: string): ForkParent {
  const request = record.result.requestSnapshot;
  const alternative = request.model.alternatives.find(path => path.id === pathId);
  const rules = [...request.model.commonRules, ...(alternative?.rules ?? [])];
  const refs = new Set(rules.flatMap(rule => rule.assumptionRefs));
  for (const resource of request.model.resources) if (resource.initial.kind === "assumption") refs.add(resource.initial.assumptionId);
  return { label: record.result.paths.find(path => path.id === pathId)?.label ?? "原长期路径", windowLabel: request.horizon === "1_year" ? "一年 · 四个季度" : request.horizon === "3_years" ? "三年 · 三个年度" : "五年 · 五个年度", sourceLabel: `冻结资料版本 ${request.profileRevision}`, preserved: ["只以当前选中路径及共同条件为父条件", "六域来源、资源边界与原期限保持原快照", "其他选择的条件不移入当前分支"], fields: request.model.assumptions.filter(item => refs.has(item.id)).map(item => ({ key: item.id, label: item.label, value: item.value, kind: item.kind === "quantity" ? "number" : "text", unit: item.kind === "quantity" ? `${item.unit} / ${item.periodUnit === "once" ? "一次" : item.periodUnit === "quarter" ? "季度" : "年"}` : "", explanation: item.evidenceSummary })) };
}
