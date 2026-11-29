"use client";

import { useId, useState } from "react";
import { Button, EpistemicSigil, MonolithCard, Select } from "@/components/ui-foundation";
import { EvidenceDrawerShell } from "@/components/formal-sandbox/evidence-detail-drawer";
import { actionLabel } from "@/components/formal-sandbox/digital-life-rules-editor";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import type { SafeSimulationTimeline } from "@/lib/formal-sandbox/timeline-contracts";
import type { FormalRunWatchpoints } from "@/lib/formal-sandbox/outcomes/watchpoint-contracts";

type PathProjection = Omit<FormalSandboxResultProjection, "strategyPaths">;
type Sample = SafeSimulationTimeline["samples"][number];
type TimelineEvent = NonNullable<Sample["ticks"][number]["event"]>;

const eventNames: Record<TimelineEvent["kind"], string> = {
  commitment: "本人行动",
  resource: "资源行动",
  relationship_response: "NPC 条件回应",
  environment: "环境条件变化",
  information_request: "询问信息",
};

const stateNames: Record<string, string> = {
  negative: "消极",
  neutral: "中性",
  positive: "积极",
  planned: "计划中",
  active: "进行中",
  fulfilled: "已完成",
  cancelled: "已取消",
  completed: "已完成",
  abandoned: "已放弃",
  available: "可用",
  unavailable: "不可用",
  awaiting_information: "等待信息",
  committed: "已作出承诺",
};

const displayValue = (
  value: string | number | null,
  kind: TimelineEvent["changes"][number]["kind"],
) =>
  value === null
    ? "未记录"
    : typeof value === "string" && kind !== "environment"
      ? stateNames[value] ?? value
      : String(value);

const disclosureClass =
  "min-h-11 cursor-pointer py-3 text-xs tracking-[0.06em] text-[var(--astral-platinum)] hover:text-[var(--astral-gold-core)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--astral-gold)] focus-visible:outline-offset-2";

function EventEvidence({
  event,
  sample,
  projection,
  active,
}: {
  event: TimelineEvent;
  sample: Sample;
  projection: PathProjection;
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setOpen(false);
  }
  return (
    <>
      <Button
        variant="horizon"
        className="mt-3 !min-h-11 !w-auto !px-4 !text-xs"
        onClick={() => setOpen(true)}
      >
        展开这一步的依据
      </Button>
      <EventEvidenceContents event={event} sample={sample} projection={projection} />
      {open && active ? (
        <EvidenceDrawerShell heading="这一步为什么发生？" onClose={() => setOpen(false)}>
          <section>
            <EpistemicSigil state="simulation">
              采样世界 {Number(sample.key.split("-").at(-1))} · 模拟事件
            </EpistemicSigil>
            <h3
              className="mt-3 text-lg font-normal text-[var(--astral-platinum)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {event.label}
            </h3>
            <p className="mt-1.5 text-xs text-[var(--astral-ash)]">
              当前路径 · 采样世界 {Number(sample.key.split("-").at(-1))} · 模拟事件
            </p>
          </section>
          <section>
            <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--astral-gold)]">
              发生了什么变化
            </h3>
            {event.changes.length ? (
              event.changes.map((change, index) => (
                <p key={index} className="mt-2.5 text-sm text-[var(--astral-silver)]">
                  <strong className="font-normal text-[var(--astral-platinum)]">
                    {change.label}
                  </strong>
                  ：{displayValue(change.before, change.kind)} →{" "}
                  {displayValue(change.after, change.kind)} {change.unit ?? ""}
                </p>
              ))
            ) : (
              <p className="mt-2.5 text-sm text-[var(--astral-ash)]">未记录可展示的状态变化。</p>
            )}
          </section>
          <EventEvidenceContents event={event} sample={sample} projection={projection} expanded />
          <p className="border border-[rgba(238,209,151,0.24)] bg-[rgba(238,209,151,0.06)] p-3 text-xs text-[var(--astral-gold)]">
            ✦ 依据限定在当前路径与采样世界；模拟事件不证明现实已经发生。
          </p>
        </EvidenceDrawerShell>
      ) : null}
    </>
  );
}

function EventEvidenceContents({
  event,
  sample,
  projection,
  expanded,
}: {
  event: TimelineEvent;
  sample: Sample;
  projection: PathProjection;
  expanded?: boolean;
}) {
  const localEvents = sample.ticks.flatMap((tick) => (tick.event ? [tick.event] : []));
  const currentIndex = localEvents.findIndex((item) => item.stepKey === event.stepKey);
  const priorEvents = localEvents
    .slice(0, currentIndex)
    .filter((item) => event.causes.priorStepKeys.includes(item.stepKey));
  const facts = projection.facts.filter((item) => event.causes.factKeys.includes(item.key));
  const assumptions = projection.assumptions.filter((item) =>
    event.causes.assumptionKeys.includes(item.key),
  );
  const rules =
    projection.digitalLifeModel?.rules.filter((item) =>
      (event.causes.ruleKeys ?? []).includes(item.key),
    ) ?? [];
  const claims = projection.claims.filter(
    (item) => event.claimKeys.includes(item.key) && item.supportingStepKeys.includes(event.stepKey),
  );

  return (
    <div className="mt-3">
      <details open={expanded || undefined} className="border-t border-[var(--astral-hair)]">
        <summary className={disclosureClass}>为什么出现这一步</summary>
        <div className="pb-3 text-sm leading-7 text-[var(--astral-silver)]">
          <p className="text-xs text-[var(--astral-ash)]">
            依据仅来自本次冻结输入与当前采样世界的模拟事件。
          </p>
          {priorEvents.length ? (
            <div className="mt-3">
              <h4 className="font-mono text-xs tracking-[0.1em] text-[var(--astral-blue)]">
                △ 之前的模拟原因
              </h4>
              <ul className="mt-1 list-disc pl-5">
                {priorEvents.map((item) => (
                  <li key={item.stepKey}>{item.label}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {facts.length ? (
            <div className="mt-3">
              <h4 className="font-mono text-xs tracking-[0.1em] text-[var(--astral-jade)]">
                ✦ Reality · 已提供的现实事实
              </h4>
              {facts.map((item) => (
                <p key={item.key}>{item.statement}</p>
              ))}
            </div>
          ) : null}
          {assumptions.length ? (
            <div className="mt-3">
              <h4 className="font-mono text-xs tracking-[0.1em] text-[var(--astral-amber)]">
                ◈ Hypothesis · 明确的模拟假设
              </h4>
              {assumptions.map((item) => (
                <p key={item.key}>{item.statement}</p>
              ))}
            </div>
          ) : null}
          {rules.length ? (
            <div className="mt-3">
              <h4 className="font-mono text-xs tracking-[0.1em] text-[var(--astral-amber)]">
                ◈ Hypothesis · 本人确认的模拟规则
              </h4>
              <ul className="mt-1 space-y-3">
                {rules.map((rule) => (
                  <li key={rule.key}>
                    <p className="text-[var(--astral-platinum)]">{actionLabel(rule.actionType)}</p>
                    <p>{rule.evidenceSummary}</p>
                    {rule.guardDescription ? <p>行动条件：{rule.guardDescription}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {event.causes.unrecorded ? (
            <p className="mt-3 text-xs text-[var(--astral-ash)]">
              部分原因未记录为可展示的依据，不用当前资料补写。
            </p>
          ) : null}
          {!priorEvents.length &&
          !facts.length &&
          !assumptions.length &&
          !rules.length &&
          !event.causes.unrecorded ? (
            <p className="mt-3 text-xs text-[var(--astral-ash)]">未记录可展示的前因。</p>
          ) : null}
        </div>
      </details>

      {claims.length ? (
        <details open={expanded || undefined} className="border-t border-[var(--astral-hair)]">
          <summary className={disclosureClass}>查看相关条件结论</summary>
          <ul className="space-y-4 pb-3 text-sm leading-7 text-[var(--astral-silver)]">
            {claims.map((claim) => {
              const supports = localEvents.filter((item) =>
                claim.supportingStepKeys.includes(item.stepKey),
              );
              return (
                <li key={claim.key}>
                  <h4 className="text-[var(--astral-platinum)]">{claim.statement}</h4>
                  <p className="text-xs text-[var(--astral-ash)]">{claim.uncertainty}</p>
                  <p className="mt-2">
                    当前采样世界的直接支持：{supports.map((item) => item.label).join("；")}
                  </p>
                  {claim.supportingStepKeys.some(
                    (key) => !localEvents.some((item) => item.stepKey === key),
                  ) ? (
                    <p className="text-xs text-[var(--astral-ash)]">
                      此结论还引用本路径其他采样世界的步骤；它们不属于当前时间线。
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs text-[var(--astral-gold-dim)]">
                    条件结论来自模拟，不代表现实中已经发生或一定发生。
                  </p>
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function SampleTimeline({
  sample,
  projection,
  runId,
  watchpoints,
  active,
  highlightedStepKeys,
}: {
  sample: Sample;
  projection: PathProjection;
  runId?: string;
  watchpoints?: FormalRunWatchpoints;
  active: boolean;
  highlightedStepKeys?: Set<string>;
}) {
  return (
    <ol className="relative mt-6 space-y-5 border-l border-[rgba(238,209,151,0.22)] pl-5 sm:pl-6">
      {sample.ticks.map((tick) => {
        const isHighlighted = Boolean(
          tick.event && highlightedStepKeys?.has(tick.event.stepKey),
        );
        const notReached = tick.status === "not_reached";
        return (
          <li
            key={tick.tickIndex}
            className="relative min-w-0 border p-4 transition sm:p-5"
            style={{
              borderColor: isHighlighted
                ? "var(--astral-gold)"
                : notReached
                  ? "rgba(214, 228, 247, 0.1)"
                  : "var(--astral-hair)",
              background: isHighlighted
                ? "linear-gradient(90deg, rgba(238, 209, 151, 0.1) 0%, rgba(11, 16, 32, 0.82) 100%)"
                : notReached
                  ? "rgba(5, 7, 17, 0.45)"
                  : "rgba(11, 16, 32, 0.72)",
              boxShadow: isHighlighted ? "0 0 22px rgba(238, 209, 151, 0.14)" : undefined,
            }}
          >
            {/* Meridian track node indicator */}
            <span
              aria-hidden="true"
              className="absolute -left-[29px] top-5 flex h-4 w-4 items-center justify-center rounded-full border bg-[#050711] text-[9px] sm:-left-[33px]"
              style={{
                borderColor: isHighlighted
                  ? "var(--astral-gold)"
                  : notReached
                    ? "rgba(143, 157, 187, 0.35)"
                    : "rgba(238, 209, 151, 0.42)",
                color: isHighlighted
                  ? "var(--astral-gold)"
                  : notReached
                    ? "var(--astral-ash)"
                    : "var(--astral-blue)",
              }}
            >
              {tick.event ? "△" : "◌"}
            </span>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                className="text-base font-normal tracking-[0.03em] text-[var(--astral-platinum)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                模拟周期 {tick.tickIndex + 1}
              </h3>
              {isHighlighted ? (
                <EpistemicSigil state="simulation" className="!px-2 !py-0.5 !text-[10px]">
                  当前结论直接支持
                </EpistemicSigil>
              ) : null}
            </div>

            {notReached ? (
              <p className="mt-2 text-xs leading-6 text-[var(--astral-ash)]">
                未到达此模拟周期。本次模拟已结束，此处没有执行事件或状态数值。
              </p>
            ) : (
              <>
                <p className="mt-1 font-mono text-[11px] tracking-[0.04em] text-[var(--astral-ash)]">
                  {tick.occurredAt ? (
                    <>
                      模拟时间：
                      <time dateTime={tick.occurredAt}>
                        {new Intl.DateTimeFormat("zh-CN", {
                          timeZone: "Asia/Shanghai",
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(tick.occurredAt))}
                      </time>
                      （北京时间）
                    </>
                  ) : (
                    "模拟时间未记录"
                  )}
                </p>

                {tick.event ? (
                  <>
                    <p className="mt-3 text-sm text-[var(--astral-platinum)]">
                      <span className="font-mono text-xs text-[var(--astral-gold)]">
                        {eventNames[tick.event.kind]}
                      </span>{" "}
                      · {tick.event.label}
                    </p>
                    <p className="mt-1.5 text-xs leading-6 text-[var(--astral-silver)]">
                      参与者：
                      {projection.participants
                        .filter((item) => tick.event!.participantKeys.includes(item.key))
                        .map((item) => item.label)
                        .join("、") || "未记录"}
                    </p>
                    {tick.event.relationshipKeys.length ? (
                      <p className="mt-1 text-xs leading-6 text-[var(--astral-silver)]">
                        涉及关系：
                        {projection.relationships
                          .filter((item) => tick.event!.relationshipKeys.includes(item.key))
                          .map((item) => item.label)
                          .join("、") || "未记录"}
                      </p>
                    ) : null}
                    {tick.event.changes.length ? (
                      <ul className="mt-3 space-y-1 border-l border-[var(--astral-hair)] pl-3 text-xs leading-6 text-[var(--astral-silver)]">
                        {tick.event.changes.map((change, index) => (
                          <li key={index}>
                            {change.label}：{displayValue(change.before, change.kind)} →{" "}
                            {displayValue(change.after, change.kind)}
                            {change.unit ? ` ${change.unit}` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-[var(--astral-ash)]">
                        本步骤未记录可展示的状态变化。
                      </p>
                    )}

                    <EventEvidence
                      event={tick.event}
                      sample={sample}
                      projection={projection}
                      active={active}
                    />

                    {runId &&
                    watchpoints?.status === "available" &&
                    watchpoints.items.some(
                      (item) =>
                        item.simulation.sampleKey === sample.key &&
                        item.simulation.stepKey === tick.event!.stepKey,
                    ) ? (
                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent("astraloom:record-watchpoint", {
                              detail: {
                                runId,
                                pathKey: "main",
                                sampleKey: sample.key,
                                stepKey: tick.event!.stepKey,
                              },
                            }),
                          )
                        }
                        className="mt-3 min-h-11 text-left text-xs tracking-[0.06em] text-[var(--astral-gold)] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--astral-gold)] active:scale-95 motion-reduce:transition-none"
                      >
                        记录这一步的实际情况
                      </button>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-3 text-xs leading-6 text-[var(--astral-ash)]">
                    本周期未选中行动，没有产生可引用的模拟事件。
                  </p>
                )}
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function PathTimeline({
  projection,
  isMain,
  runId,
  watchpoints,
  active,
  highlightedStepKeys,
}: {
  projection: PathProjection;
  isMain: boolean;
  runId?: string;
  watchpoints?: FormalRunWatchpoints;
  active: boolean;
  highlightedStepKeys?: Set<string>;
}) {
  const [sampleKey, setSampleKey] = useState(projection.timeline?.samples[0]?.key ?? "");
  const samples = projection.timeline?.samples ?? [];
  const sample = samples.find((item) => item.key === sampleKey) ?? samples[0];
  if (!projection.timeline) {
    return (
      <p className="mt-5 text-sm leading-7 text-[var(--astral-ash)]">
        此历史运行未记录逐周期时间线。下方原有模拟步骤仍可阅读；不会用当前资料补写历史。
      </p>
    );
  }
  return (
    <>
      <label className="mt-4 block max-w-sm text-xs tracking-[0.08em] text-[var(--astral-gold)]">
        采样世界
        <Select
          aria-label="采样世界"
          className="mt-2 max-w-full focus-visible:outline focus-visible:outline-2"
          value={sample?.key ?? ""}
          onChange={(event) => setSampleKey(event.target.value)}
        >
          {samples.map((item, index) => (
            <option key={item.key} value={item.key}>
              采样世界 {index + 1}
            </option>
          ))}
        </Select>
      </label>
      <p className="mt-3 text-xs leading-6 text-[var(--astral-ash)]" role="status">
        当前只展示采样世界 {samples.indexOf(sample) + 1}
        ；采样代表重复模拟，不是独立策略，也不是现实发生概率。
      </p>
      {sample ? (
        <SampleTimeline
          key={sample.key}
          sample={sample}
          projection={projection}
          runId={isMain ? runId : undefined}
          watchpoints={isMain ? watchpoints : undefined}
          active={active}
          highlightedStepKeys={isMain ? highlightedStepKeys : undefined}
        />
      ) : (
        <p className="mt-5 text-sm text-[var(--astral-ash)]">未记录可展示的采样世界。</p>
      )}
      {isMain ? (
        <a
          href="#run-outcome-observations"
          className="mt-4 inline-flex min-h-11 items-center text-xs tracking-[0.08em] text-[var(--astral-gold)] underline underline-offset-4 hover:text-[var(--astral-gold-core)] focus-visible:outline focus-visible:outline-2"
        >
          记录现实后来发生了什么 <span aria-hidden="true">→</span>
        </a>
      ) : (
        <p className="mt-4 text-xs text-[var(--astral-ash)]">
          此策略的条件结论独立阅读；主路径反馈不会代替本策略反馈。
        </p>
      )}
    </>
  );
}

export function LifeTimeline({
  projection,
  runId,
  watchpoints,
  active = true,
  highlightedStepKeys,
}: {
  projection: FormalSandboxResultProjection;
  runId?: string;
  watchpoints?: FormalRunWatchpoints;
  active?: boolean;
  highlightedStepKeys?: Set<string>;
}) {
  const titleId = useId();
  const [pathKey, setPathKey] = useState("main");
  const paths = [
    { key: "main", label: "本人主路径", projection },
    ...(projection.strategyPaths ?? []).map((path, index) => ({
      ...path,
      label: `策略 ${index + 1} · ${path.label}`,
    })),
  ];
  const selectedPath = paths.find((path) => path.key === pathKey) ?? paths[0];

  return (
    <section aria-labelledby={titleId} className="mt-8 min-w-0">
      <MonolithCard className="min-w-0 break-words" innerClassName="p-5 sm:p-7">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--astral-gold-dim)]">
          EPHEMERIS TIMELINE · 星历演变轨道
        </p>
        <h2
          id={titleId}
          className="mt-1.5 text-xl font-normal tracking-[0.03em] text-[var(--astral-platinum)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          数字生命时间线
        </h2>
        <p className="mt-3 max-w-prose text-sm leading-7 text-[var(--astral-silver)]">
          按本次实际执行的模拟周期，查看行动、条件回应与状态变化。模拟时间属于沙盘，不是现实事件日期或预测承诺。
        </p>
        <p className="mt-1.5 max-w-prose text-xs leading-6 text-[var(--astral-ash)]">
          现实输入、明确假设与模拟事件分别追溯；独立的象征对照不作为事件依据。
        </p>

        <label className="mt-5 block max-w-sm text-xs tracking-[0.08em] text-[var(--astral-gold)]">
          模拟路径
          <Select
            aria-label="模拟路径"
            className="mt-2 max-w-full focus-visible:outline focus-visible:outline-2"
            value={selectedPath.key}
            onChange={(event) => setPathKey(event.target.value)}
          >
            {paths.map((path) => (
              <option key={path.key} value={path.key}>
                {path.label}
              </option>
            ))}
          </Select>
        </label>

        <PathTimeline
          key={selectedPath.key}
          projection={selectedPath.projection}
          isMain={selectedPath.key === "main"}
          runId={runId}
          watchpoints={watchpoints}
          active={active}
          highlightedStepKeys={highlightedStepKeys}
        />
      </MonolithCard>
    </section>
  );
}
