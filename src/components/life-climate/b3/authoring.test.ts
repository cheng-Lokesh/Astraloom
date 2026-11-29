import { describe, expect, it } from "vitest";
import { draftPrerequisiteIssue, prerequisiteIssue, type AuthoringRow } from "./authoring";

const row = (id: string, kind: AuthoringRow["rule"]["kind"], stages: number[], order: number, path = "common", prior?: string): AuthoringRow => ({ path, rule: { id, label: id, kind, stages, order, guard: prior ? { all: [{ kind: "rule_executed", ruleId: prior }] } : null } });

describe("B3 prerequisite authoring semantics", () => {
  it("allows any phase in an earlier stage, earlier same-stage phase, and earlier same-phase order", () => {
    for (const [previous, current] of [
      [row("已学习", "investment_cycle", [1], 9), row("迁居", "relocation", [2], 0)],
      [row("背景变化", "scenario_change", [1], 9), row("迁居", "relocation", [1], 0)],
      [row("先收支", "recurring_resource_flow", [1], 0), row("后收支", "recurring_resource_flow", [1], 1)],
    ]) expect(prerequisiteIssue(current, previous.rule.id, [previous, current], "1_year")).toBeNull();
  });
  it("requires an eligible predecessor for every selected stage", () => {
    const previous = row("先收支", "recurring_resource_flow", [2], 0);
    const current = row("持续投入", "investment_cycle", [1, 2, 3], 1);
    expect(prerequisiteIssue(current, previous.rule.id, [previous, current], "3_years")).toMatch(/持续投入.*先收支.*第 1 年.*顺序/);
  });
  it("excludes other alternatives and forbids common rules depending on one alternative", () => {
    const previous = row("选择一支出", "recurring_resource_flow", [1], 0, "choice-one");
    for (const path of ["choice-two", "common"]) {
      const current = row("后续支出", "recurring_resource_flow", [2], 1, path);
      expect(prerequisiteIssue(current, previous.rule.id, [previous, current], "1_year")).toMatch(/另一条选择/);
    }
    const current = row("后续支出", "recurring_resource_flow", [2], 1, "choice-one");
    expect(prerequisiteIssue(current, previous.rule.id, [previous, current], "1_year")).toBeNull();
    expect(prerequisiteIssue(current, previous.rule.id, [{ ...previous, path: "common" }, current], "1_year")).toBeNull();
  });
  it("rejects self, missing and cyclic dependencies without changing the draft", () => {
    const first = row("先收支", "recurring_resource_flow", [1], 0, "common", "后收支");
    const second = row("后收支", "recurring_resource_flow", [1], 1, "common", "先收支");
    const rows = [first, second]; const frozen = JSON.stringify(rows);
    expect(prerequisiteIssue(first, first.rule.id, rows, "1_year")).toMatch(/自身/);
    expect(prerequisiteIssue(first, "已删除", rows, "1_year")).toMatch(/移除/);
    expect(prerequisiteIssue(second, first.rule.id, rows, "1_year")).toMatch(/循环/);
    expect(draftPrerequisiteIssue(rows, "1_year")).toMatch(/顺序/);
    expect(JSON.stringify(rows)).toBe(frozen);
  });
  it("does not constrain historical investment progress by the investment execution stage", () => {
    const investment = row("已含历史投入", "investment_cycle", [3], 0);
    const readiness = row("第一季度核对", "transition_readiness", [1], 1);
    readiness.rule.guard = { all: [{ kind: "investment_at_least", investmentId: "已有投入", amountAssumptionId: "最低投入" }] };
    expect(draftPrerequisiteIssue([investment, readiness], "1_year")).toBeNull();
  });
});
