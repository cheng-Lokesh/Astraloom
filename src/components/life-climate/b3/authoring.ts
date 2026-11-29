import type { LifeClimateB3Horizon, LifeClimateB3Rule } from "@/lib/life-climate/b3/contracts";
import { stageName, type RuleKind } from "./model";

export type AuthoringRule = Pick<LifeClimateB3Rule, "id" | "label" | "kind" | "stages" | "order" | "guard">;
export type AuthoringRow = { path: string; rule: AuthoringRule };

// This mirrors the fixed B3 execution phases; moving a row only changes order within its phase.
const phases: Record<RuleKind, number> = { scenario_change: 0, one_time_resource_change: 1, relocation: 1, recurring_resource_flow: 2, investment_cycle: 3, guarded_structure_transition: 4, transition_readiness: 4 };

export function prerequisiteIssue(current: AuthoringRow, priorId: string, rows: AuthoringRow[], horizon: LifeClimateB3Horizon): string | null {
  const previous = rows.find(row => row.rule.id === priorId);
  const name = current.rule.label.trim() || "这项条件";
  if (!previous) return `“${name}”的已执行前提已被移除。请重新选择前提，再添加或保存。`;
  const prefix = `“${name}”不能把“${previous.rule.label}”作为已执行前提`;
  if (priorId === current.rule.id) return `${prefix}：条件不能依赖自身。请选择更早执行的其他条件。`;
  if (previous.path !== "common" && previous.path !== current.path) return `${prefix}：它属于另一条选择。请选择本路径或所有路径共同的条件。`;
  const at = current.rule.stages.find(stage => !previous.rule.stages.some(before => before < stage || before === stage && (phases[previous.rule.kind] < phases[current.rule.kind] || phases[previous.rule.kind] === phases[current.rule.kind] && previous.rule.order < current.rule.order)));
  if (at !== undefined) return `${prefix}：${stageName(horizon, at)}的执行顺序不满足先后要求。请把前提安排到更早阶段，或选择本阶段更早执行的条件。同阶段先处理背景，再处理迁居与一次变化、逐期收支、学习投入，最后处理结构变化与转型核对；同类条件可调整列表顺序。`;
  const visits = new Set<string>();
  const reachesCurrent = (id: string): boolean => {
    if (id === current.rule.id) return true;
    if (visits.has(id)) return false;
    visits.add(id);
    return rows.find(row => row.rule.id === id)?.rule.guard?.all.some(guard => guard.kind === "rule_executed" && reachesCurrent(guard.ruleId)) ?? false;
  };
  if (reachesCurrent(priorId)) return `${prefix}：两者的前提形成循环。请解除其中一项依赖，并核对阶段与执行顺序。`;
  return null;
}

export function draftPrerequisiteIssue(rows: AuthoringRow[], horizon: LifeClimateB3Horizon): string | null {
  for (const row of rows) for (const guard of row.rule.guard?.all ?? []) {
    if (guard.kind !== "rule_executed") continue;
    const issue = prerequisiteIssue(row, guard.ruleId, rows, horizon);
    if (issue) return issue;
  }
  return null;
}
