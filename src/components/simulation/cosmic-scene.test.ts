import { describe, expect, it } from "vitest";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import { buildCosmicScenes, cosmicDuration, pairKey } from "./cosmic-scene";

const projection: Pick<FormalSandboxResultProjection, "participants" | "relationships" | "steps"> = {
  participants: [
    { key: "person-1", label: "我", role: "scenario decision maker" },
    { key: "person-2", label: "主管", role: "frozen participant" },
    { key: "person-3", label: "同事", role: "frozen participant" },
  ],
  relationships: [{ key: "relation-1", fromPersonKey: "person-1", toPersonKey: "person-2", label: "协作" }],
  steps: [{
    key: "step-1", order: 1, label: "询问安排", kind: "sandbox_simulation",
    boundary: "simulation_step", participantKeys: ["person-1", "person-2", "person-3"],
    relationshipKeys: ["relation-1", "relation-missing"],
  }],
};

describe("cosmic playback", () => {
  it("shows the recorded event and draws only supported relationships", () => {
    const [scene] = buildCosmicScenes(projection);
    expect(scene.events[0]).toMatchObject({
      label: "询问安排",
      people: ["person-1", "person-2", "person-3"],
      links: [["person-1", "person-2"]],
    });
  });

  it("keeps recorded sample steps and strategy paths independent", () => {
    const occurredAt = "2026-01-01T00:00:00Z";
    const events: NonNullable<FormalSandboxResultProjection["timeline"]>["samples"][number]["ticks"] = [
      { tickIndex: 0, status: "no_actions", occurredAt, event: null },
      { tickIndex: 1, status: "event", occurredAt, event: {
        stepKey: "step-2", label: "只在该样本发生的事件", kind: "information_request",
        participantKeys: ["person-2", "person-missing"], relationshipKeys: [],
        changes: [], causes: { priorStepKeys: ["step-1"], factKeys: [], assumptionKeys: [], unrecorded: false }, claimKeys: [],
      } },
      { tickIndex: 2, status: "not_reached", occurredAt: null, event: null },
    ];
    const fullProjection: FormalSandboxResultProjection = {
      ...projection,
      facts: [],
      assumptions: [],
      claims: [],
      resourceChanges: [],
      realityProfile: {
        status: "not_recorded", revision: null, facts: [], assumptions: [], unknowns: [],
        structuredResources: [], structuredConstraints: [], worldVariables: [],
      },
    };
    const scenes = buildCosmicScenes({
      ...fullProjection,
      timeline: {
        version: "formal-simulation-timeline-v1",
        samples: [
          { key: "sample-1", terminalStatus: "completed", ticks: events },
          { key: "sample-2", terminalStatus: "completed", ticks: events },
          { key: "sample-3", terminalStatus: "completed", ticks: events },
        ],
      },
      strategyPaths: [{ key: "path-1", label: "独立备选", projection: fullProjection }],
    });
    expect(scenes.map((scene) => scene.key)).toEqual(["main/sample-1", "main/sample-2", "main/sample-3", "path-1"]);
    expect(scenes[0].events).toMatchObject([{
      stepKey: "step-2", people: ["person-2"], priorStepKeys: ["step-1"], at: 5.2,
    }]);
    expect(scenes[3].events.map((event) => event.stepKey)).toEqual(["step-1"]);
    expect(cosmicDuration(scenes[0])).toBeCloseTo(7.8);
    expect(cosmicDuration({ ...scenes[0], events: [] })).toBe(0);
  });

  it("uses an undirected key and skips self-links", () => {
    expect(pairKey("a", "b")).toBe(pairKey("b", "a"));
    expect(pairKey("a", "a")).toBeNull();
    expect(pairKey("a:b", "c")).not.toBe(pairKey("a", "b:c"));
  });
});
