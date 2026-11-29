import { describe, expect, it, vi } from "vitest";

import { buildAutoDigitalLifeRules, createSimulationRequestKeys, launchAutoSimulation, namedParticipant, prepareAutoSimulation } from "./orchestrator";

const seedId = "49fa7c9b-d364-492f-8b92-db85f94c4284";
const manager = "9b808163-42ee-44b5-b209-1d030b3ac7de";
const teammate = "aa94bdd8-0914-4ea1-8537-42b019c52010";
const input = {
  question: "如何选择接下来的项目安排？",
  situationSummary: "我所在的团队有两个并行项目，目前只能优先完成其中一个，需要和直属主管和同事确认可用时间。",
  decisionOptions: "先核对可用时间",
  timeWindow: "30_days" as const,
  privacyAccepted: true,
};
const people = [
  { id: manager, display_name: "主管", relationship_to_user: "团队主管", status: "candidate" as const },
  { id: teammate, display_name: "同事", relationship_to_user: "项目同事", status: "needs_confirmation" as const },
];

describe("C-end automatic simulation review gate", () => {
  it("asks for actual consent before sending the first request", async () => {
    const networking = vi.fn();
    const result = await prepareAutoSimulation({ ...input, privacyAccepted: false }, createSimulationRequestKeys(), undefined, networking);
    expect(result).toMatchObject({ ok: false, code: "validation" });
    expect(networking).not.toHaveBeenCalled();
  });

  it("prepares people for review without confirming, creating a graph, or starting a run", async () => {
    const networking = vi.fn()
      .mockResolvedValueOnce(Response.json({ seedContext: { id: seedId } }))
      .mockResolvedValueOnce(Response.json({ ok: true, people }));
    const keys = createSimulationRequestKeys();
    const prepared = await prepareAutoSimulation(input, keys, undefined, networking);
    expect(prepared).toEqual({ ok: true, data: { seedId, people } });
    expect(networking.mock.calls.map(([url]) => url)).toEqual(["/api/seed-context", "/api/key-people/extract"]);
    expect(JSON.parse(networking.mock.calls[0][1].body).submissionKey).toBe(keys.submit);
  });

  it("only confirms user-selected people and reuses the same request key after uncertainty", async () => {
    const networking = vi.fn().mockRejectedValue(new Error("no receipt"));
    const keys = createSimulationRequestKeys();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect((await launchAutoSimulation(input, { seedId, people }, [manager], keys, undefined, networking)).ok).toBe(false);
    }
    expect(networking.mock.calls.map(([url, init]) => [url, JSON.parse(init.body)])).toEqual(
      Array.from({ length: 2 }, () => ["/api/key-people/confirm", {
        selector: { seed_id: seedId }, idempotency_key: keys.confirm,
        operations: [{ type: "confirm", person_id: manager }],
      }]),
    );
  });
});

it("keeps reviewed choices distinct and does not fabricate an alternative without input", () => {
  const context = {
    graphSnapshotId: seedId, agentSnapshotId: manager, profileRevision: 0,
    agents: [
      { key: "person-1", label: "我", role: "user_core" as const },
      { key: "person-2", label: "备选", role: "user_variant" as const },
    ],
    relationships: [], resources: [],
  };
  const prompt = { ...input, decisionOptions: "方案 A：先按原scope推进；方案 B：缩小项目范围" };
  const rules = buildAutoDigitalLifeRules(context, prompt);
  expect(rules?.strategies.map(item => item.label)).toEqual(["缩小项目范围"]);
  expect(rules?.actions.map(action => action.operation)).toMatchObject([
    { actionType: "update_commitment", label: "先按原scope推进" },
    { actionType: "update_commitment", label: "缩小项目范围" },
  ]);
  expect(buildAutoDigitalLifeRules(context, input)?.strategies).toEqual([]);
});

it("runs the reviewed main choice and alternative through the real engine with no pre-existing profile", async () => {
  const { buildFormalSandboxRunV2 } = await import("@/lib/formal-sandbox/runtime");
  const { createEmptyRealityProfileDraft } = await import("@/lib/reality-profile/profile");
  const { projectFormalSandboxResult } = await import("@/lib/formal-sandbox/result-projection.server");
  const graphId = "33333333-3333-4333-8333-333333333333";
  const snapshotId = "44444444-4444-4444-8444-444444444444";
  const self = "55555555-5555-4555-8555-555555555555";
  const variant = "66666666-6666-4666-8666-666666666666";
  const agents = [
    { id: self, displayName: "我", actorType: "self" as const, sourceRole: "user_core" as const, evidenceRefs: ["seed:user_question"] },
    { id: variant, displayName: "备选视角", actorType: "self" as const, sourceRole: "user_variant" as const, evidenceRefs: ["seed:user_question"] },
    { id: manager, displayName: "项目负责人", actorType: "third_party" as const, sourceRole: "npc" as const, evidenceRefs: ["seed:key_people"] },
  ];
  const digitalLifeRules = buildAutoDigitalLifeRules({
    graphSnapshotId: graphId, agentSnapshotId: snapshotId, profileRevision: 0,
    agents: agents.map((person, index) => ({ key: `person-${index + 1}`, label: person.displayName, role: person.sourceRole })),
    relationships: [{ key: "relation-1", fromPersonKey: "person-1", toPersonKey: "person-3", label: "共同推进项目" }],
    resources: [],
  }, { ...input, decisionOptions: "按原计划交付；缩小范围后交付" }) ?? undefined;
  expect(digitalLifeRules).toBeDefined();
  const result = await buildFormalSandboxRunV2({
    ownerId: teammate, seedContextId: seedId, graphSnapshotId: graphId, agentSnapshotId: snapshotId,
    realityProfileSnapshot: { ownerId: teammate, seedContextId: seedId, profileId: null, revision: 0, profile: createEmptyRealityProfileDraft() },
    horizonDays: 30, deterministicSeed: 1701, startedAt: "2026-08-30T04:00:00.000Z",
    seedSummary: input.situationSummary,
    agents, edges: [{ id: "77777777-7777-4777-8777-777777777777", fromAgentId: self, toAgentId: manager, relationshipType: "professional", evidenceRefs: ["seed:key_people"] }],
    safetyLevel: "safe", symbolicLens: { mode: "bounded_fusion", summary: "可选解读不进入因果模拟" },
    calibrationSnapshot: { source: "none", signals: [] }, digitalLifeRules,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  const projection = projectFormalSandboxResult(result.bundle);
  expect(projection?.steps.length).toBeGreaterThan(0);
  expect(projection?.strategyPaths[0]).toMatchObject({ label: "缩小范围后交付", projection: { steps: expect.arrayContaining([expect.objectContaining({ boundary: "simulation_step" })]) } });
}, 30_000);

it("lets a manually added supervisor be confirmed independently of an extracted one", async () => {
  const networking = vi.fn()
    .mockResolvedValueOnce(Response.json({ seedContext: { id: seedId } }))
    .mockResolvedValueOnce(Response.json({ ok: true, people: [{...people[0],display_name:"直属主管"}] }));
  const keys = createSimulationRequestKeys();
  const submission = { ...input, peopleHint: "直属主管、项目主管" };
  const review = await prepareAutoSimulation(submission, keys, undefined, networking);
  expect(review.ok).toBe(true);
  if (!review.ok) return;
  expect(JSON.parse(networking.mock.calls[0][1].body).participantLabels).toEqual(["直属主管","项目主管"]);
  review.data.people.push(namedParticipant("项目主管"));
  expect(review.data.people.map(p => p.display_name)).toEqual(["直属主管", "项目主管"]);
  networking.mockResolvedValueOnce(Response.json({ok:true,people:[{...people[0],display_name:"项目主管",status:"confirmed"}]}))
    .mockResolvedValueOnce(Response.json({}, {status:503}));
  await launchAutoSimulation(submission, review.data, [review.data.people[1].id], keys, undefined, networking);
  expect(JSON.parse(networking.mock.calls[2][1].body).operations).toMatchObject([{type:"supplement",display_name:"项目主管"}]);
  expect(networking.mock.calls[3][0]).toBe("/api/agents/generate");
});

it("recovers a manual-only confirmation with the same request after an interrupted response", async () => {
  const keys = createSimulationRequestKeys();
  const person = namedParticipant("项目主管李老师");
  const prepared = { seedId, people: [person] };
  const networking = vi.fn()
    .mockRejectedValueOnce(new Error("connection interrupted"))
    .mockResolvedValueOnce(Response.json({
      ok: true,
      people: [{ ...people[0], display_name: person.display_name, status: "confirmed" }],
    }))
    .mockResolvedValueOnce(Response.json({}, { status: 503 }));
  await launchAutoSimulation(input, prepared, [person.id], keys, undefined, networking);
  await launchAutoSimulation(input, prepared, [person.id], keys, undefined, networking);
  expect(networking.mock.calls[0][1].body).toEqual(networking.mock.calls[1][1].body);
  expect(JSON.parse(networking.mock.calls[0][1].body)).toMatchObject({
    idempotency_key: keys.confirm,
    operations: [{ type: "supplement", display_name: "项目主管李老师", role_type: "participant" }],
  });
  expect(networking.mock.calls[2][0]).toBe("/api/agents/generate");
});

it("gives both confirmed contacts separate turns before the main commitment", () => {
  const context = {
    graphSnapshotId: seedId, agentSnapshotId: manager, profileRevision: 0,
    agents: [
      { key: "person-1", label: "我", role: "user_core" as const },
      { key: "person-2", label: "直属主管", role: "npc" as const },
      { key: "person-3", label: "项目主管", role: "npc" as const },
    ],
    relationships: [
      { key: "relation-1", label: "汇报", fromPersonKey: "person-1", toPersonKey: "person-2" },
      { key: "relation-2", label: "协作", fromPersonKey: "person-3", toPersonKey: "person-1" },
    ], resources: [],
  };
  const actions = buildAutoDigitalLifeRules(context, {...input,scenePlan:{paths:[{label:"核实两项安排",steps:[
    {kind:"ask",person:"直属主管",text:"能否确认第一项安排？"},{kind:"ask",person:"项目主管",text:"能否确认第二项安排？"},{kind:"action",text:"整理回复"}]}]}})?.actions;
  expect(actions?.map(a => a.operation)).toMatchObject([
    { actionType: "request_information", targetPersonKey: "person-2" },
    { actionType: "request_information", targetPersonKey: "person-3" },
    { actionType: "update_commitment" },
  ]);
  expect(actions?.[2].when).toEqual({ kind: "after_rule", ruleKey: "rule-2" });
});

it("compares two reviewed responses and different demands on the same time budget", () => {
  const context = {graphSnapshotId:seedId,agentSnapshotId:manager,profileRevision:1,
    agents:[{key:"person-1",label:"本人",role:"user_core" as const},{key:"person-2",label:"直属主管",role:"npc" as const},
      {key:"person-3",label:"项目主管",role:"npc" as const},{key:"person-4",label:"备选",role:"user_variant" as const}],
    relationships:[{key:"relation-1",label:"上级",fromPersonKey:"person-1",toPersonKey:"person-2"},
      {key:"relation-2",label:"项目",fromPersonKey:"person-1",toPersonKey:"person-3"}],
    resources:[{key:"resource-1",label:"可支配工时",available:8,minimum:0,maximum:8,unit:"小时",usePerTick:null,classification:"fact" as const,evidenceSummary:"本人提供的时间预算"}]};
  const rules = buildAutoDigitalLifeRules(context,{...input,resourceScenario:{available:8,applyTiming:false,paths:[
    {person:"直属主管",signal:"positive",hours:4},{person:"项目主管",signal:"neutral",hours:2}]}});
  expect(rules?.actions.map(a=>a.operation.actionType)).toEqual(["request_information","update_relation_signal","allocate_resource","request_information","update_relation_signal","allocate_resource"]);
  expect(rules?.actions[5]).toMatchObject({pathKey:"person-4",operation:{resourceKey:"resource-1",amount:2}});
});
