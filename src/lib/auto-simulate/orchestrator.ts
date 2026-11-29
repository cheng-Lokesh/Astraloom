import { reviewedResourceRules, saveScenarioInputs, scenarioSchema, type ResourceScenario } from "./resource-scenario";
import { participantBasis, accountBasisSchema, type AccountBasis } from "@/lib/reality-intake/account-basis";
import { z } from "zod";

import { createFormalSandboxClient } from "@/lib/formal-sandbox/client";
import { safeDigitalLifeContextSchema, type SafeDigitalLifeContext } from "@/lib/formal-sandbox/model-context";
import { digitalLifeSafeText, type DigitalLifeRules } from "@/lib/digital-life/model";
import { verifySafety } from "@/lib/safety/safety-verifier";
import type { SeedContextDraft } from "@/types/seed-context";

export type AutoSimulateInput = {
  question: string;
  situationSummary: string;
  timeWindow: "30_days" | "90_days";
  decisionOptions?: string;
  worries?: string;
  forbiddenActions?: string;
  peopleHint?: string;
  allowProvider?: boolean;
  resourceScenario?: ResourceScenario;
  externalCondition?: string;
  privacyAccepted: boolean;
};

const seedSchema = z.object({ basis: accountBasisSchema.optional(), seedContext: z.object({ id: z.string().uuid() }) });
const peopleSchema = z.object({
  ok: z.literal(true),
  people: z.array(z.object({
    id: z.string().uuid(), display_name: z.string().min(1).max(120),
    relationship_to_user: z.string().max(80),
    status: z.enum(["candidate", "needs_confirmation", "confirmed", "deleted", "merged"]),
  })),
});
const okSchema = z.object({ ok: z.literal(true) });
const lockedGraphSchema = okSchema.extend({ graph: z.object({ id: z.string().uuid() }) });
type Person = z.infer<typeof peopleSchema>["people"][number];
function isManager(name: string) {
  return /主管|上级|经理|老板|manager|supervisor/i.test(name);
}

export function namedParticipant(name: string): Person {
  const relationship = isManager(name) ? "主管" : "本人提供的参与者";
  return { id: "draft:" + name, display_name: name, relationship_to_user: relationship, status: "candidate" };
}
type Prepared = { seedId: string; basis?: AccountBasis; people: Person[] };
type Failure = { ok: false; code: "unauthenticated" | "safety_blocked" | "validation" | "timing_unavailable" | "failed"; message: string };
type ResponsePayload<T> = { ok: true; data: T } | Failure;
type Progress = (message: string) => void;
type Fetcher = typeof fetch;

export function createSimulationRequestKeys() {
  return {
    submit: crypto.randomUUID(),
    identify: crypto.randomUUID(),
    confirm: crypto.randomUUID(),
    agents: crypto.randomUUID(),
    graph: crypto.randomUUID(),
    lock: crypto.randomUUID(),
    run: crypto.randomUUID(),
  };
}
type RequestKeys = ReturnType<typeof createSimulationRequestKeys>;

function rejected(message: string, code: Failure["code"] = "failed"): Failure {
  return { ok: false, code, message };
}

function remoteFailure(status: number, errorCode: unknown, fallback: string) {
  if (status === 401) return rejected("请登录后继续推演。", "unauthenticated");
  if (errorCode === "safety_blocked" || errorCode === "safety_downgraded") {
    return rejected("这段处境涉及需要谨慎处理的内容，暂时无法开始推演。", "safety_blocked");
  }
  return rejected(fallback);
}

async function readResponse<T>(response: Response, schema: z.ZodType<T>, fallback: string): Promise<ResponsePayload<T>> {
  const body = await response.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (response.ok && parsed.success) return { ok: true, data: parsed.data };
  return remoteFailure(response.status, body?.error_code ?? body?.errorCode, fallback);
}

function post(fetcher: Fetcher, url: string, body: unknown) {
  return fetcher(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

function sanitizeRuleText(value: string, fallback: string, maxLen = 120): string {
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

export function simulationOptions(input: AutoSimulateInput) {
  const choices = (input.decisionOptions ?? "").split(/[\n；;]+/)
    .map(line => line.replace(/^\s*(?:方案\s*[A-CＡ-Ｃ1-3一二三]|[1-3])[：:、.)．\s]+/i, ""))
    .map(line => sanitizeRuleText(line, "", 100)).filter(Boolean);
  return [...new Set(choices)].slice(0, 3);
}

export function buildAutoDigitalLifeRules(
  context: SafeDigitalLifeContext,
  input: AutoSimulateInput,
  basis?: AccountBasis,
): DigitalLifeRules | null {
  if(input.resourceScenario) return reviewedResourceRules(context, input.resourceScenario, basis);
  const core = context.agents.find(agent => agent.role === "user_core");
  if (!core) return null;
  const options = simulationOptions(input);
  const connected = new Set(context.relationships.flatMap(relation =>
    relation.fromPersonKey === core.key ? [relation.toPersonKey]
      : relation.toPersonKey === core.key ? [relation.fromPersonKey] : []));
  const contactLimit = input.timeWindow === "30_days" ? 2 : 5;
  const contacts = context.agents.filter(agent => connected.has(agent.key) && (agent.role === "npc" || agent.role === "group")).slice(0, contactLimit);
  const actions: DigitalLifeRules["actions"] = [];
  const strategies: DigitalLifeRules["strategies"] = [];

  for (const [index, contact] of contacts.entries()) {
    const fact = participantBasis(basis,contact.label);
    const source = fact && sanitizeRuleText(fact.questionContext,"",75);
    actions.push({
    key: `rule-${index + 1}`,
    pathKey: "main",
    actorKey: core.key,
    when: index === 0 ? { kind: "at_tick", tickIndex: 0 } : { kind: "after_rule", ruleKey: `rule-${index}` },
    operation: { actionType: "request_information", targetPersonKey: contact.key,
      question: source ? `核实：${source}` : sanitizeRuleText(input.question, "确认本次决策的关键信息", 100) },
    classification: "assumption",
    confirmedForSimulation: true,
    evidenceSummary: source && fact ? `${fact.references} · 待核实：${source}` : "根据本人复核过的处境与参与者建立",
    });
  }

  const defaultAction = options[0] ?? "核对已知条件，再决定下一步";
  function addCommitment(actorKey: string, pathKey: string, label: string) {
    const number = actions.length + 1;
    actions.push({
      key: `rule-${number}`,
      pathKey,
      actorKey,
      when: pathKey === "main" && contacts.length > 0
        ? { kind: "after_rule", ruleKey: `rule-${contacts.length}` }
        : { kind: "at_tick", tickIndex: 0 },
      operation: { actionType: "update_commitment", commitmentKey: `commitment-${number}`, label, status: "active" },
      classification: "assumption",
      confirmedForSimulation: true,
      evidenceSummary: "根据本人复核的拟议做法建立",
    });
  }
  addCommitment(core.key, "main", defaultAction);

  const variants = context.agents.filter(agent => agent.role === "user_variant");
  options.slice(1).forEach((option, index) => {
    const variant = variants[index];
    if (!variant) return;
    strategies.push({ participantKey: variant.key, label: option, confirmedForSimulation: true,
      evidenceSummary: "本人填写并复核的备选做法" });
    addCommitment(variant.key, variant.key, option);
  });

  return {
    version: "digital-life-rules-v1",
    graphSnapshotId: context.graphSnapshotId,
    agentSnapshotId: context.agentSnapshotId,
    profileRevision: context.profileRevision,
    strategies,
    actions,
  };
}

export async function prepareAutoSimulation(
  input: AutoSimulateInput,
  keys: RequestKeys,
  onProgress?: Progress,
  fetcher: Fetcher = fetch,
): Promise<ResponsePayload<Prepared>> {
  const question = input.question.trim();
  const situation = input.situationSummary.trim();
  if (question.length < 8 || situation.length < 20) return rejected("请写清问题（至少 8 字）和已知背景（至少 20 字）。", "validation");
  if (!input.privacyAccepted) return rejected("请先确认你愿意保存本次处境用于推演。", "validation");

  const hints = (input.peopleHint ?? "")
    .replace(/(主管[甲乙]?)[和与](?=[^、，,；;\n]{0,20}主管)/g, "$1、")
    .split(/[、，,；;\n]+/).map(name => name.trim()).filter(Boolean);
  if (hints.length > 25) return rejected("每次最多填写 25 位参与者。", "validation");
  if (hints.some(name => name.length > 120)) return rejected("每位人物的称呼最多 120 字，请用顿号分隔不同的人。", "validation");

  const now = new Date().toISOString();
  const draft: SeedContextDraft = {
    id: keys.submit,
    questionText: question,
    trackType: "crossroad",
    timeWindow: input.timeWindow,
    situationSummary: situation,
    keyPeopleText: input.peopleHint?.trim() ?? "",
    decisionOptions: input.decisionOptions?.trim() ?? "",
    worries: input.worries?.trim() ?? "",
    forbiddenActions: input.forbiddenActions?.trim() ?? "",
    privacyAck: input.privacyAccepted,
    privacySafetyAck: input.privacyAccepted,
    locale: "zh",
    status: "submitted",
    createdAt: now,
    updatedAt: now,
  };
  const safety = verifySafety({ seedContext: draft });
  if (safety.safetyLevel === "blocked" || safety.safetyLevel === "downgraded") {
    return rejected(safety.userMessage || "这种处境暂时无法开始推演。", "safety_blocked");
  }

  try {
    onProgress?.("正在保存你提供的处境…");
    const saved = await readResponse(await post(fetcher, "/api/seed-context", { draft, submissionKey: keys.submit, participantLabels: hints, accountBasis:{allowProvider:input.allowProvider === true} }), seedSchema, "暂时无法保存处境，内容仍在，你可以重试。");
    if (!saved.ok) return saved;
    const seedId = saved.data.seedContext.id;
    onProgress?.("正在整理这次决策涉及的人物…");
    const extracted = await readResponse(await post(fetcher, "/api/key-people/extract", {
      selector: { seed_id: seedId }, idempotency_key: keys.identify,
    }), peopleSchema, "暂时无法整理人物，可以重试。");
    if (!extracted.ok) return extracted;
    const people = extracted.data.people.filter(person => person.status !== "deleted" && person.status !== "merged");
    const known = new Set(extracted.data.people.map(person=>person.display_name));
    for (const item of saved.data.basis?.items ?? []) {
      if (item.kind !== "extracted" || !item.participant || known.has(item.participant)) continue;
      people.push(namedParticipant(item.participant));
      known.add(item.participant);
    }
    return {
      ok: true,
      data: { seedId, people, ...(saved.data.basis ? {basis:saved.data.basis} : {}) },
    };
  } catch {
    return rejected("连接中断。继续重试时会沿用这次记录。");
  }
}

export async function launchAutoSimulation(
  input: AutoSimulateInput,
  prepared: Prepared,
  selected: readonly string[],
  keys: RequestKeys,
  onProgress?: Progress,
  fetcher: Fetcher = fetch,
): Promise<ResponsePayload<{ runId: string; status: string }>> {
  const checked = new Set(selected);
  const people = prepared.people.filter(person => person.status === "confirmed" || checked.has(person.id));
  if (!people.length) return rejected("请先确认至少一位参与这次决策的人。", "validation");
  const selector = { seed_id: prepared.seedId };
  try {
    const operations = people.filter(person => person.status !== "confirmed").map(person =>
      person.id.startsWith("draft:")
        ? { type: "supplement", display_name: person.display_name, relationship_to_user: person.relationship_to_user, role_type: isManager(person.display_name) ? "authority" : "participant" }
        : { type: "confirm", person_id: person.id });
    if (operations.length > 25) return rejected("每次最多确认 25 位参与者。", "validation");
    if (operations.length) {
      const confirmed = await readResponse(await post(fetcher, "/api/key-people/confirm", {
        selector, idempotency_key: keys.confirm, operations,
      }), peopleSchema, "暂时无法保存你确认的人物，可以重试。");
      if (!confirmed.ok) return confirmed;
      const allConfirmed = people.every(person => confirmed.data.people.some(saved => {
        if (saved.status !== "confirmed") return false;
        return person.id.startsWith("draft:") ? saved.display_name === person.display_name : saved.id === person.id;
      }));
      if (!allConfirmed) {
        return rejected("部分人物未能确认，暂时无法继续。");
      }
    }

    const condition = input.externalCondition?.trim();
    if (condition && !digitalLifeSafeText.safeParse(condition).success) return rejected("请用 240 字以内描述要比较的外部条件。","validation");
    if (input.resourceScenario) {
      const scenario=scenarioSchema.safeParse(input.resourceScenario);
      if(!scenario.success || scenario.data.paths.some(path=>!people.some(p=>p.display_name===path.person))) return rejected("请核对参与者、可用工时和各条路径的投入。","validation");
    }
    if ((input.resourceScenario || condition) && !await saveScenarioInputs(fetcher, prepared.seedId, input.resourceScenario, condition)) {
      return rejected("暂时无法保存工时或外部条件，请核对现实档案后重试。");
    }
    onProgress?.("正在为已确认的人物建立关系模型…");
    const agents = await readResponse(await post(fetcher, "/api/agents/generate", {
      selector, idempotency_key: keys.agents, include_parallel_selves: (input.resourceScenario?.paths.length ?? simulationOptions(input).length) > 1,
    }), okSchema, "暂时无法准备人物模型，可以重试。");
    if (!agents.ok) return agents;

    const graph = await readResponse(await post(fetcher, "/api/graph/generate", {
      selector, idempotency_key: keys.graph,
    }), okSchema, "暂时无法准备关系网络，可以重试。");
    if (!graph.ok) return graph;

    const locked = await readResponse(await post(fetcher, "/api/graph/lock", {
      selector, idempotency_key: keys.lock,
    }), lockedGraphSchema, "暂时无法准备推演，可以重试。");
    if (!locked.ok) return locked;

    onProgress?.("正在启动推演…");
    const model = await readResponse(await fetcher(`/api/sandbox/model-context?graph_id=${encodeURIComponent(locked.data.graph.id)}`, { cache: "no-store" }),
      z.object({ context: safeDigitalLifeContextSchema }), "暂时无法读取推演条件，可以重试。");
    if (!model.ok) return model;

    const digitalLifeRules = buildAutoDigitalLifeRules(model.data.context, input, prepared.basis);
    if (!digitalLifeRules) return rejected("这次推演缺少本人视角，请回到总控台查看当前记录。");
    const sandbox=createFormalSandboxClient(fetcher);
    let defaultPlanning;
    if (input.resourceScenario?.applyTiming) {
      const planning=await sandbox.planningContext(model.data.context.graphSnapshotId);
      if(!planning.ok || planning.data.context.symbolicFusion.status!=="eligible") return rejected("请先保存并授权本次使用的命理资料，或关闭时间调权。","timing_unavailable");
      const resource=planning.data.context.resources.find(r=>r.label==="可支配工时" && r.unit==="小时");
      if(!resource) return rejected("缺少已核对的可支配工时。");
      defaultPlanning={version:"formal-default-planner-v1" as const,consentContext:planning.data.context.consentContext,
        resources:[{resourceKey:resource.resourceKey,totalBudgetLimit:input.resourceScenario.available,confirmedForSimulation:true as const}],
        fusion:{enabled:true as const,confirmedForSimulation:true as const}};
    }
    const result = await sandbox.start({
      graphSnapshotId: model.data.context.graphSnapshotId,
      idempotencyKey: keys.run,
      horizonDays: input.timeWindow === "30_days" ? 30 : 90,
      digitalLifeRules, defaultPlanning,
    });
    if (!result.ok) return remoteFailure(result.status, result.errorCode, "暂时无法启动推演，可以重试。");
    return { ok: true, data: { runId: result.data.run.id, status: result.data.run.status } };
  } catch {
    return rejected("连接中断。继续重试时会沿用这次记录。");
  }
}
