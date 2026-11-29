import { describe, expect, it } from "vitest";
import { answerFromRunEvidence } from "./agent-evidence";

const participant = { key: "person-2", label: "招聘方", role: "frozen participant" as const };
const step = { kind: "sandbox_simulation" as const, boundary: "simulation_step" as const, relationshipKeys: [] };
const projection = { participants: [participant], claims: [], steps: [
  { ...step, key: "step-1", order: 1, participantKeys: ["person-2"], label: "招聘方确认答复期限" },
  { ...step, key: "step-2", order: 2, participantKeys: ["person-3"], label: "其他人决定内部预算" },
] };

describe("evidence-grounded character questions", () => {
  it("limits replies to recorded events for the selected participant", () => {
    const answer = answerFromRunEvidence(projection, { agentId: "person-2", message: "答复期限是什么？", tone: "温和试探" });
    expect(answer?.evidenceStepKeys).toEqual(["step-1"]);
    expect(answer?.reply).toContain("招聘方确认答复期限");
    expect(answer?.reply).not.toContain("内部预算");
  });

  it("refuses a participant missing from this path", () => {
    expect(answerFromRunEvidence(projection, { agentId: "person-7", message: "答复期限是什么？", tone: "温和试探" })).toBeNull();
  });
});
