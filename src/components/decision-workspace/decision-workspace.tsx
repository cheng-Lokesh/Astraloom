"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import {
  Button,
  ButtonLink,
  EpistemicSigil,
  MonolithCard,
  Select,
  SurfaceCard,
} from "@/components/ui-foundation";
import { OutcomeObservations } from "@/components/formal-sandbox/outcome-observations";
import {
  createFormalSandboxClient,
  type FormalSandboxResultProjection,
} from "@/lib/formal-sandbox/client";
import { useProductWorkspace } from "@/lib/product-workspace/store";
import { WhatIf } from "./what-if";
import { DecisionChecklist } from "./decision-checklist";
import { EvidenceLedger } from "./evidence-ledger";
import { readWorkspaceRun, runOptionLabel, type WorkspaceRun } from "./run-context";

export type DecisionModule = "compare" | "agents" | "evidence" | "actions";

const pages: Record<
  DecisionModule,
  { eyebrow: string; title: string; description: string }
> = {
  compare: {
    eyebrow: "BRANCH LAB · 路径分岔对照",
    title: "平行分支实验室",
    description: "对照不同选择下发生了什么，找出真正改变走向的条件与转折节点。",
  },
  agents: {
    eyebrow: "CONSTELLATION AGENTS · 关键人物档案",
    title: "人物智能体库",
    description: "回看这次推演中的人物、关系网络与参与过的受控模拟事件。",
  },
  evidence: {
    eyebrow: "EVIDENCE LEDGER · 认知边界账本",
    title: "现实证据库",
    description: "核对这次推演使用了哪些现实事实、显式条件假设与明确保留的未知项。",
  },
  actions: {
    eyebrow: "REALITY TRACKING · 现实回访与行动",
    title: "行动与现实追踪",
    description: "准备沟通与观察窗口，记录已经发生的现实变化，再带着新事实进入下一轮。",
  },
};

const idPath = (page: string, runId: string) =>
  `/app/${page}?run_id=${encodeURIComponent(runId)}`;
const resultPath = (runId: string) => idPath("simulation/result", runId);

function Card({
  eyebrow,
  heading,
  children,
}: {
  eyebrow?: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <SurfaceCard className="min-w-0 space-y-3.5 p-5 sm:p-6">
      <div>
        {eyebrow ? (
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--astral-gold-dim)]">
            {eyebrow}
          </p>
        ) : null}
        <h2
          className="mt-1 text-lg font-normal tracking-[0.03em] text-[var(--astral-platinum)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {heading}
        </h2>
      </div>
      {children}
    </SurfaceCard>
  );
}

export function DecisionWorkspace({
  module,
  runId,
}: {
  module: DecisionModule;
  runId?: string;
}) {
  return (
    <AppShell>
      <WorkspacePage key={`${module}/${runId ?? ""}`} module={module} requestedId={runId} />
    </AppShell>
  );
}

function WorkspacePage({
  module,
  requestedId,
}: {
  module: DecisionModule;
  requestedId?: string;
}) {
  const router = useRouter();
  const { selectRun } = useProductWorkspace();
  const [run, setRun] = useState<WorkspaceRun | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const client = createFormalSandboxClient((url, init) =>
      fetch(url, { ...init, signal: controller.signal }),
    );
    void readWorkspaceRun(requestedId, client).then((state) => {
      if (controller.signal.aborted) return;
      setRun(state);
      if (state.kind === "ready") selectRun(state.runId);
    });
    return () => controller.abort();
  }, [attempt, requestedId, selectRun]);

  const heading = pages[module];
  const here = requestedId ? idPath(module, requestedId) : `/app/${module}`;

  return (
    <main id="main-content" className="mx-auto w-full max-w-6xl space-y-7">
      <MonolithCard innerClassName="space-y-5 p-6 sm:p-8">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-[var(--astral-gold)]">
            {heading.eyebrow}
          </p>
          <h1
            className="astral-ink-moonlight mt-2 text-2xl font-normal tracking-[0.04em] sm:text-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {heading.title}
          </h1>
          <p className="mt-2.5 max-w-prose text-sm leading-7 text-[var(--astral-silver)]">
            {heading.description}
          </p>
        </div>

        {run?.kind === "ready" ? (
          <div className="flex flex-wrap items-end gap-3 border-t border-[var(--astral-hair)] pt-4">
            <label className="min-w-0 max-w-full text-xs tracking-[0.08em] text-[var(--astral-gold-dim)]">
              选择推演记录
              <Select
                value={run.runId}
                className="mt-1.5 block max-w-full"
                onChange={(event) => router.push(idPath(module, event.target.value))}
              >
                {!run.runs.some((item) => item.id === run.runId) ? (
                  <option value={run.runId}>当前推演</option>
                ) : null}
                {run.runs.map((item, index) => (
                  <option key={item.id} value={item.id}>
                    {index + 1}. {runOptionLabel(item)}
                  </option>
                ))}
              </Select>
            </label>
            <ButtonLink href={resultPath(run.runId)} variant="horizon">
              返回推演沙盘 →
            </ButtonLink>
          </div>
        ) : null}
      </MonolithCard>

      {run === null ? (
        <p role="status" className="text-sm text-[var(--astral-silver)]">
          正在读取推演记录…
        </p>
      ) : null}

      {run?.kind === "sign-in" ? (
        <Card eyebrow="ACCESS" heading="登录后查看你的推演">
          <ButtonLink href={`/login?next=${encodeURIComponent(here)}`} variant="eclipse">
            前往登录
          </ButtonLink>
        </Card>
      ) : null}

      {run?.kind === "missing" ? (
        <Card
          eyebrow="NO RECORD"
          heading={requestedId ? "这次推演无法打开" : "还没有完成的推演"}
        >
          <ButtonLink
            href={requestedId ? "/app/archive" : "/app/new/intake"}
            variant="eclipse"
          >
            {requestedId ? "打开推演档案" : "新建推演"}
          </ButtonLink>
        </Card>
      ) : null}

      {run?.kind === "error" ? (
        <Card eyebrow="RECOVERY" heading="暂时无法读取推演">
          <Button
            variant="horizon"
            onClick={() => {
              setRun(null);
              setAttempt((value) => value + 1);
            }}
          >
            重新加载
          </Button>
        </Card>
      ) : null}

      {run?.kind === "ready" ? (
        <DecisionContents module={module} runId={run.runId} projection={run.projection} />
      ) : null}
    </main>
  );
}

export function DecisionContents({
  module,
  runId,
  projection,
}: {
  module: DecisionModule;
  runId: string;
  projection: FormalSandboxResultProjection;
}) {
  if (module === "compare") return <Comparison runId={runId} projection={projection} />;
  if (module === "agents") return <People projection={projection} />;
  if (module === "evidence") return <Evidence projection={projection} runId={runId} />;
  return (
    <div className="space-y-6">
      <DecisionChecklist runId={runId} />
      <OutcomeObservations runId={runId} result={projection} />
    </div>
  );
}

function Comparison({
  runId,
  projection,
}: {
  runId: string;
  projection: FormalSandboxResultProjection;
}) {
  const paths = [
    { key: "main", label: "主路径", projection },
    ...(projection.strategyPaths ?? []),
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <EpistemicSigil state="simulation">{paths.length} 条已计算路径</EpistemicSigil>
        {projection.digitalLifeModel ? (
          <ButtonLink
            variant="eclipse"
            href={`/app/start?revise_run=${encodeURIComponent(runId)}`}
          >
            ✦ 复核条件，准备下一轮
          </ButtonLink>
        ) : null}
      </div>

      <WhatIf key={runId} runId={runId} />

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {paths.map((path, index) => (
          <Card
            key={path.key}
            eyebrow={`TRAJECTORY 0${index + 1}`}
            heading={path.label}
          >
            <p className="font-mono text-[11px] tracking-[0.06em] text-[var(--astral-ash)]">
              {path.projection.steps.length} 条模拟事件 ·{" "}
              {path.projection.timeline
                ? `${path.projection.timeline.samples.length} 个轨迹样本`
                : "样本明细未记录"}
            </p>
            {path.projection.claims.length ? (
              <ol className="space-y-4">
                {path.projection.claims.map((claim) => (
                  <li className="border-t border-[var(--astral-hair)] pt-3.5" key={claim.key}>
                    <p className="text-sm leading-6 text-[var(--astral-platinum)]">
                      {claim.statement}
                    </p>
                    <p className="mt-1 text-xs leading-6 text-[var(--astral-ash)]">
                      {claim.uncertainty}
                    </p>
                    <details className="mt-1.5">
                      <summary className="min-h-11 cursor-pointer py-2 text-xs tracking-[0.06em] text-[var(--astral-gold)]">
                        查看支撑事件
                      </summary>
                      <ul className="list-disc space-y-2 pl-4 text-xs leading-6 text-[var(--astral-silver)]">
                        {path.projection.steps
                          .filter((step) => claim.supportingStepKeys.includes(step.key))
                          .map((step) => (
                            <li key={step.key}>{step.label}</li>
                          ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[var(--astral-ash)]">本路径没有可展示的条件结论。</p>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function People({ projection }: { projection: FormalSandboxResultProjection }) {
  const [selected, setSelected] = useState(projection.participants[0]?.key);
  const person = projection.participants.find((item) => item.key === selected);
  const lookup = new Map(projection.participants.map((item) => [item.key, item.label]));

  return (
    <div className="grid gap-5 lg:grid-cols-[17.5rem_minmax(0,1fr)]">
      <Card eyebrow="ROSTER" heading="本次推演的人物">
        {projection.participants.length ? (
          <ul className="space-y-1.5">
            {projection.participants.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  aria-pressed={item.key === selected}
                  onClick={() => setSelected(item.key)}
                  className="min-h-11 w-full border border-transparent px-3.5 text-left text-sm text-[var(--astral-silver)] transition [overflow-wrap:anywhere] hover:border-[var(--astral-hair)] hover:bg-[var(--astral-gold-soft)] hover:text-[var(--astral-platinum)] aria-pressed:border-[var(--astral-gold-line)] aria-pressed:bg-[var(--astral-gold-soft)] aria-pressed:text-[var(--astral-gold-core)]"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--astral-ash)]">这份记录没有公开的人物资料。</p>
        )}
      </Card>

      {person ? (
        <Card
          eyebrow={person.role === "scenario decision maker" ? "CORE SELF · 本人视角" : "PARTICIPANT · 模拟角色"}
          heading={person.label}
        >
          <div className="space-y-4">
            <div>
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--astral-gold)]">
                关系与依据
              </h3>
              <ul className="mt-2 space-y-2 text-sm leading-6 text-[var(--astral-silver)]">
                {projection.relationships
                  .filter(
                    (item) =>
                      item.fromPersonKey === person.key || item.toPersonKey === person.key,
                  )
                  .map((item) => (
                    <li
                      key={item.key}
                      className="border-l border-[var(--astral-gold-line)] pl-3"
                    >
                      {lookup.get(item.fromPersonKey)} → {lookup.get(item.toPersonKey)} ·{" "}
                      {item.label}
                    </li>
                  ))}
              </ul>
            </div>

            <div className="border-t border-[var(--astral-hair)] pt-4">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--astral-gold)]">
                参与过的模拟事件
              </h3>
              {projection.steps.some((step) => step.participantKeys.includes(person.key)) ? (
                <ul className="mt-2 space-y-2 text-sm leading-6 text-[var(--astral-silver)]">
                  {projection.steps
                    .filter((step) => step.participantKeys.includes(person.key))
                    .map((step) => (
                      <li key={step.key} className="border border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] px-3.5 py-2.5">
                        {step.label}
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-[var(--astral-ash)]">
                  本次没有记录此人物参与的事件。
                </p>
              )}
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function Evidence({
  projection,
  runId,
}: {
  projection: FormalSandboxResultProjection;
  runId: string;
}) {
  const groups = [
    {
      state: "reality" as const,
      eyebrow: "REALITY",
      label: "你提供的现实信息",
      items: [...projection.facts, ...projection.realityProfile.facts],
    },
    {
      state: "hypothesis" as const,
      eyebrow: "HYPOTHESIS",
      label: "推演采用的假设",
      items: [...projection.assumptions, ...projection.realityProfile.assumptions],
    },
    {
      state: "unknown" as const,
      eyebrow: "UNKNOWN",
      label: "仍待核实的信息",
      items: projection.realityProfile.unknowns,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={idPath("actions", runId)} variant="eclipse">
          ✦ 记录现实进展
        </ButtonLink>
        <ButtonLink href={`${resultPath(runId)}#run-result-overview`} variant="horizon">
          查看模拟依据 →
        </ButtonLink>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {groups.map((group) => (
          <Card key={group.state} eyebrow={group.eyebrow} heading={group.label}>
            <EpistemicSigil state={group.state}>{group.items.length} 条</EpistemicSigil>
            {group.items.length ? (
              <ul className="divide-y divide-[var(--astral-hair)] text-sm [overflow-wrap:anywhere]">
                {group.items.map((item, index) => (
                  <li key={`${item.key}/${index}`} className="py-3 text-[var(--astral-silver)]">
                    {"statement" in item ? item.statement : item.label}
                    {"evidenceSummary" in item ? (
                      <p className="mt-1 text-xs text-[var(--astral-ash)]">
                        {item.evidenceSummary}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--astral-ash)]">没有记录。</p>
            )}
          </Card>
        ))}
      </div>

      <EvidenceLedger key={runId} runId={runId} />
    </div>
  );
}
