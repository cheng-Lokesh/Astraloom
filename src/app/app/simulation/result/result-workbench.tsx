"use client";

import { AccountBasisDetails } from "@/components/formal-sandbox/account-basis-details";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";

import {
  Button,
  ButtonLink,
  CelestialDivider,
  EpistemicSigil,
  MonolithCard,
  SurfaceCard,
} from "@/components/ui-foundation";
import {
  createFormalSandboxClient,
  type FormalSandboxResultProjection,
} from "@/lib/formal-sandbox/client";
import type { ResultRequestState } from "@/lib/formal-sandbox/result-request-gate";
import { actionLabel } from "@/components/formal-sandbox/digital-life-rules-editor";
import { FrozenSymbolicResult } from "./frozen-symbolic-result";
import { FrozenDefaultPlanningResult } from "./frozen-default-planning";
import { FrozenEnvironmentConditions } from "./frozen-environment-conditions";
import { FrozenWorldGuards } from "./frozen-world-guards";
import { OutcomeObservations } from "@/components/formal-sandbox/outcome-observations";
import { LifeTimeline } from "./life-timeline";
import { ResultSectionNavigation } from "./result-section-navigation";
import { FrozenUsedCorrections } from "./frozen-used-corrections";
import type { FormalRunWatchpoints } from "@/lib/formal-sandbox/outcomes/watchpoint-contracts";
import { EvidenceDetailDrawer } from "@/components/formal-sandbox/evidence-detail-drawer";
import { CosmicSimulationStage } from "@/components/simulation/cosmic-simulation-stage";
import { ForkWorkbench } from "@/components/scenario-fork/fork-workbench";
import { formalForkParent } from "@/components/scenario-fork/fork-adapters";

type Rating = "useful" | "mixed" | "off";
export type FeedbackState = { rating: Rating | null; comment: string; message: string; saved: boolean };
export const initialFeedbackState: FeedbackState = { rating: null, comment: "", message: "", saved: false };
export type FeedbackAction =
  | { type: "comment_changed"; comment: string }
  | { type: "save_started" }
  | { type: "save_succeeded"; rating: Rating }
  | { type: "save_failed" };

export function feedbackReducer(state: FeedbackState, action: FeedbackAction): FeedbackState {
  if (action.type === "comment_changed") return { ...state, comment: action.comment };
  if (action.type === "save_started") return { ...state, message: "", saved: false };
  if (action.type === "save_succeeded") {
    return { ...state, rating: action.rating, message: "已记录你的反馈，后续推演会更有针对性。", saved: true };
  }
  return { ...state, message: "保存失败，你的内容还保留着，可以稍后再试。", saved: false };
}

export type FeedbackTargetType = "claim" | "agent" | "relation_edge";
export type TargetedRating = "accurate" | "partly_right" | "off" | "unclear" | "not_happened_yet";
export type FeedbackTarget = { targetType: FeedbackTargetType; targetKey: string; targetLabel: string };
export type TargetedFeedbackState = { rating: TargetedRating | null; comment: string; message: string; saved: boolean };
export const initialTargetedFeedbackState: TargetedFeedbackState = { rating: null, comment: "", message: "", saved: false };
export type TargetedFeedbackAction =
  | { type: "target_changed" }
  | { type: "rating_changed"; rating: TargetedRating }
  | { type: "comment_changed"; comment: string }
  | { type: "save_started" }
  | { type: "save_succeeded" }
  | { type: "save_failed" };

export function targetedFeedbackReducer(state: TargetedFeedbackState, action: TargetedFeedbackAction): TargetedFeedbackState {
  if (action.type === "target_changed") return initialTargetedFeedbackState;
  if (action.type === "rating_changed") return { ...state, rating: action.rating, message: "", saved: false };
  if (action.type === "comment_changed") return { ...state, comment: action.comment, message: "", saved: false };
  if (action.type === "save_started") return { ...state, message: "" };
  if (action.type === "save_succeeded") return { ...state, message: "已保存这条评价。", saved: true };
  return { ...state, message: "未能保存，请稍后重试。", saved: false };
}

const targetedRatings: Record<FeedbackTargetType, Array<{ value: TargetedRating; label: string }>> = {
  claim: [
    { value: "accurate", label: "准确" },
    { value: "partly_right", label: "部分准确" },
    { value: "off", label: "不太准" },
    { value: "unclear", label: "不清楚" },
    { value: "not_happened_yet", label: "尚未发生" },
  ],
  agent: [
    { value: "accurate", label: "符合" },
    { value: "partly_right", label: "部分符合" },
    { value: "off", label: "不符合" },
    { value: "unclear", label: "不清楚" },
  ],
  relation_edge: [
    { value: "accurate", label: "符合" },
    { value: "partly_right", label: "部分符合" },
    { value: "off", label: "不符合" },
    { value: "unclear", label: "不清楚" },
  ],
};

export function TargetedFeedbackPanel({
  targetType,
  targetLabel,
  state,
  onRatingChange,
  onCommentChange,
  onSave,
  saving,
}: {
  targetType: FeedbackTargetType;
  targetKey: string;
  targetLabel: string;
  state: TargetedFeedbackState;
  onRatingChange: (rating: TargetedRating) => void;
  onCommentChange: (comment: string) => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <SurfaceCard className="mt-4 p-4">
      <h3 className="text-sm font-normal text-[var(--astral-platinum)]">{{ claim: "评价这条结论", agent: "评价这位人物", relation_edge: "评价这段关系" }[targetType]}</h3>
      <p className="text-xs">反馈供后续推演参考，不会更改本次结果。</p>
      <p className="mt-1.5 text-xs text-[var(--astral-silver)]">{targetLabel}</p>
      <fieldset className="mt-3">
        <legend className="text-xs text-[var(--astral-ash)]">选择最接近的评价</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {targetedRatings[targetType].map((choice, index) => {
            const id = `target-feedback-${targetType}-choice-${index + 1}`;
            return (
              <label
                key={choice.value}
                htmlFor={id}
                className="flex min-h-10 cursor-pointer items-center gap-2 border border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] px-3 text-xs text-[var(--astral-silver)] transition hover:border-[var(--astral-gold-line)]"
              >
                <input
                  id={id}
                  type="radio"
                  name={`target-feedback-${targetType}`}
                  value={choice.value}
                  checked={state.rating === choice.value}
                  onChange={() => onRatingChange(choice.value)}
                />
                <span>{choice.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <textarea
        value={state.comment}
        onChange={(event) => onCommentChange(event.target.value)}
        maxLength={2000}
        aria-label="补充说明（选填）"
        placeholder="补充说明（选填）"
        className="mf-input mt-3 min-h-20 w-full p-3 text-sm"
      />
      <Button
        type="button"
        variant="eclipse"
        onClick={onSave}
        disabled={!state.rating || saving || state.saved}
        className="mt-3 !min-h-10 !w-auto !px-4 !text-xs"
      >
        {saving ? "保存中…" : "保存评价"}
      </Button>
      {state.message ? (
        <p role="status" className="mt-2 text-xs text-[var(--astral-gold)]">
          {state.message}
        </p>
      ) : null}
    </SurfaceCard>
  );
}

export function activateClaimFromKeyboard(key: string, claimKey: string, choose: (key: string) => void) {
  if (key !== "Enter" && key !== " ") return false;
  choose(claimKey);
  return true;
}

const RATING_LABELS: Record<Rating, string> = {
  useful: "很有启发",
  mixed: "部分参考",
  off: "不太符合",
};

export function FeedbackPanel({
  state,
  onCommentChange,
  onSave,
}: {
  state: FeedbackState;
  onCommentChange: (comment: string) => void;
  onSave: (rating: Rating) => void;
}) {
  return (
    <SurfaceCard className="mt-8 p-6">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--astral-gold-dim)]">
        CALIBRATION FEEDBACK · 推演校准反馈
      </p>
      <h2
        className="mt-1.5 text-lg font-normal text-[var(--astral-platinum)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        这次推演对你有启发吗？
      </h2>
      <p className="mt-1 text-xs text-[var(--astral-ash)]">
        你的反馈会用来让后续推演更贴合你的实际情况。
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {(["useful", "mixed", "off"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onSave(value)}
            aria-pressed={state.rating === value}
            className={`min-h-11 border px-4 py-2 text-xs tracking-[0.06em] transition active:scale-95 ${
              state.rating === value
                ? "border-[var(--astral-gold)] bg-[var(--astral-gold-soft)] text-[var(--astral-gold-core)]"
                : "border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] text-[var(--astral-silver)] hover:border-[var(--astral-gold-line)] hover:text-[var(--astral-platinum)]"
            }`}
          >
            {RATING_LABELS[value]}
          </button>
        ))}
      </div>
      <textarea
        value={state.comment}
        onChange={(event) => onCommentChange(event.target.value)}
        maxLength={2000}
        rows={2}
        className="mf-input mt-3 w-full p-3 text-sm"
        placeholder="可以顺手记一句你的想法或现实中发生的变化（选填）"
      />
      {state.message ? (
        <p role="status" className="mt-2.5 text-xs text-[var(--astral-gold)]">
          {state.message}
        </p>
      ) : null}
      {state.saved && <ButtonLink href="/app/dashboard" variant="horizon" className="mt-4 !w-auto">
        回到决策总控台
      </ButtonLink>}
    </SurfaceCard>
  );
}

export function FrozenRealityProfileCard({ profile }: { profile: FormalSandboxResultProjection["realityProfile"] }) {
  return (
    <SurfaceCard className="mt-6 p-5">
      <h3
        className="text-base font-normal text-[var(--astral-platinum)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        本次使用的背景资料
      </h3>
      {profile.status === "frozen" ? (
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <EpistemicSigil state="reality">已知事实</EpistemicSigil>
            {profile.facts.length ? (
              profile.facts.map((item) => (
                <p key={item.key} className="mt-2.5 text-sm text-[var(--astral-silver)]">
                  <strong className="font-normal text-[var(--astral-platinum)]">{item.label}：</strong>
                  {item.statement}
                </p>
              ))
            ) : (
              <p className="mt-2 text-xs text-[var(--astral-ash)]">无</p>
            )}
          </div>
          <div>
            <EpistemicSigil state="hypothesis">推演假设</EpistemicSigil>
            {profile.assumptions.length ? (
              profile.assumptions.map((item) => (
                <p key={item.key} className="mt-2.5 text-sm text-[var(--astral-silver)]">
                  <strong className="font-normal text-[var(--astral-platinum)]">{item.label}：</strong>
                  {item.statement}
                </p>
              ))
            ) : (
              <p className="mt-2 text-xs text-[var(--astral-ash)]">无</p>
            )}
          </div>
          <div>
            <EpistemicSigil state="unknown">待确认项</EpistemicSigil>
            {profile.unknowns.length ? (
              profile.unknowns.map((item) => (
                <p key={item.key} className="mt-2.5 text-sm text-[var(--astral-ash)]">
                  {item.label}
                </p>
              ))
            ) : (
              <p className="mt-2 text-xs text-[var(--astral-ash)]">无</p>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-[var(--astral-ash)]">本次未附带额外背景档案。</p>
      )}
      {profile.status === "frozen" && (
        <div className="mt-5 space-y-4 border-t border-[var(--astral-hair)] pt-4 text-sm">
          {profile.structuredResources.length > 0 && <section>
            <h4>冻结的结构化资源</h4>
            {profile.structuredResources.map((item) => <div key={item.key} className="mt-2">
              <p>{item.label} · {item.available} {item.unit} · {item.classification === "fact" ? "事实" : "模拟假设"}</p>
              <p>范围 {item.minimum}–{item.maximum} {item.unit}{item.usePerTick !== null && `，每次行动变化 ${item.usePerTick} ${item.unit}`}</p>
              <p>{item.evidenceSummary}</p>
            </div>)}
          </section>}
          {profile.structuredConstraints.length > 0 && <section>
            <h4>冻结的时间限制</h4>
            {profile.structuredConstraints.map((item) => <div key={item.key} className="mt-2">
              <p>{item.label} · {item.resourceLabel} · 截止 {item.rule.value}</p>
              <p>{item.classification === "fact" ? "事实" : "模拟假设"} · {item.evidenceSummary}</p>
            </div>)}
          </section>}
          {profile.worldVariables.length > 0 && <section>
            <h4>进入本次模拟的压力与外部变量</h4>
            {profile.worldVariables.map((item) => <div key={item.key} className="mt-2">
              <p>{item.label} · {item.value} · {item.classification === "fact" ? "事实" : "模拟假设"}</p>
              <p>{item.evidenceSummary}</p>
              <p>{item.state === "static_without_explicit_rule" ? "未提供变化规则，保持静态"
                : item.state === "explicit_condition" ? "此处显示初始值，变化记录在对应路径的模拟事件中。" : "本次运行未记录该变量的模拟状态。"}</p>
            </div>)}
          </section>}
        </div>
      )}
    </SurfaceCard>
  );
}

export function ResourceChangeCard({ changes }: { changes: FormalSandboxResultProjection["resourceChanges"] }) {
  const paths = [...new Set(changes.map((item) => item.pathKey))];
  if (!paths.length) return null;
  return (
    <SurfaceCard className="mt-6 p-5">
      <h3
        className="text-base font-normal text-[var(--astral-platinum)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        结构化资源变化 · 模拟路径
      </h3>
      <p className="mt-2 text-sm">数值来自本次模拟，不代表现实中已经发生或必然发生。</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {paths.map((pathKey) => (
          <section key={pathKey} className="border border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] p-4">
            <h4 className="font-mono text-xs tracking-[0.12em] text-[var(--astral-gold)]">
              路径 {pathKey.slice("path-".length)}
            </h4>
            {changes
              .filter((item) => item.pathKey === pathKey)
              .map((item) => (
                <p key={item.key} className="mt-2 text-sm leading-6 text-[var(--astral-silver)]">
                  <strong className="font-normal text-[var(--astral-platinum)]">{item.label}</strong>
                  ：{item.before} → {item.after} {item.unit}
                </p>
              ))}
          </section>
        ))}
      </div>
    </SurfaceCard>
  );
}

export function DigitalLifeModelCard({ model }: { model?: FormalSandboxResultProjection["digitalLifeModel"] }) {
  if (!model || model.status === "not_recorded") return <p className="mt-5 text-sm">本次运行未记录数字生命规则。</p>;
  const labels = new Map(model.agents.map((agent) => [agent.key, agent.label]));
  return (
    <SurfaceCard className="mt-6 min-w-0 p-5">
      <h3
        className="text-base font-normal text-[var(--astral-platinum)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        参与角色与模拟行动
      </h3>
      <ul className="mt-3 space-y-2 text-sm">
        {model.background.map((item) => <li key={item.key}>
          {{ fact: "事实", assumption: "假设", unknown: "未知" }[item.classification]} · {item.label}
          {item.classification !== "unknown" && ` · ${item.value}`} · {item.evidenceSummary}
        </li>)}
      </ul>
      <div className="mt-3 space-y-2 text-sm text-[var(--astral-silver)]">
        {model.agents.map((agent) => (
          <p key={agent.key}>{agent.label}</p>
        ))}
      </div>
      {model.rules.length ? (
        <div className="mt-4 border-t border-[var(--astral-hair)] pt-4 text-sm">
          {model.rules.map((rule, index) => (
            <p key={rule.key} className="mt-2 text-[var(--astral-silver)]">
              行动 {index + 1} · {labels.get(rule.actorKey) ?? "角色"} · {actionLabel(rule.actionType)}
              <br />{rule.when.kind === "at_tick" ? `第 ${rule.when.tickIndex + 1} 模拟周期` :
                `行动 ${model.rules.findIndex((other) => rule.when.kind === "after_rule" && other.key === rule.when.ruleKey) + 1} 完成后`}
              {" · "}{rule.evidenceSummary}
            </p>
          ))}
        </div>
      ) : null}
      <ButtonLink href="/app/reality-profile" variant="horizon">修正下次推演使用的资料</ButtonLink>
    </SurfaceCard>
  );
}

function RelationshipChangeLedger({ projection }: { projection: FormalSandboxResultProjection }) {
  const directions = { positive: "积极", neutral: "中性", negative: "消极" };
  if (!projection.relationshipChanges?.length) return null;
  return (
    <section className="mt-5">
      <h4 className="font-mono text-xs tracking-[0.14em] text-[var(--astral-gold)]">关系倾向变化</h4>
      {projection.relationshipChanges.map((change) => (
        <p key={change.key} className="mt-2 text-sm text-[var(--astral-silver)]">
          {projection.relationships.find((item) => item.key === change.relationshipKey)?.label ?? "关系"} ·{" "}
          {directions[change.before]} → {directions[change.after]}
        </p>
      ))}
    </section>
  );
}

export function StrategyPathsCard({ paths = [] }: { paths?: FormalSandboxResultProjection["strategyPaths"] }) {
  if (!paths.length) return <p className="mt-5 text-sm">本次未设置独立策略，可查看主模拟的采样路径。</p>;
  return (
    <section className="mt-6 space-y-4">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--astral-gold-dim)]">
          ALTERNATIVE BRANCHES · 策略分岔对照
        </p>
        <h3
          className="mt-1 text-xl font-normal text-[var(--astral-platinum)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          备选思路对比
        </h3>
      </div>
      {paths.map((path, index) => (
        <SurfaceCard key={path.key} className="min-w-0 p-5">
          <h4
            className="text-base font-normal text-[var(--astral-platinum)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            备选方案 {index + 1} · {path.label}
          </h4>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <EpistemicSigil state="simulation">推演结论</EpistemicSigil>
              {path.projection.claims.map((claim) => (
                <div key={claim.key} className="mt-2.5 text-sm leading-6">
                  <p className="text-[var(--astral-platinum)]">{claim.statement}</p>
                  <p className="text-xs text-[var(--astral-ash)]">{claim.uncertainty}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="font-mono text-xs tracking-[0.12em] text-[var(--astral-gold-dim)]">
                关键推演节点
              </p>
              {path.projection.steps.map((step) => (
                <p key={step.key} className="mt-2 text-sm text-[var(--astral-silver)]">
                  步骤 {step.order} · {step.label}
                </p>
              ))}
            </div>
          </div>
          <ResourceChangeCard changes={path.projection.resourceChanges} />
          <RelationshipChangeLedger projection={path.projection} />
          <FrozenEnvironmentConditions projection={path.projection} />
          <FrozenWorldGuards observations={path.projection.guardObservations} steps={path.projection.steps}
            ruleLabels={Object.fromEntries(path.projection.digitalLifeModel?.rules.map((rule, i) => [rule.key, `行动 ${i + 1} · ${actionLabel(rule.actionType)}`]) ?? [])} />
          <FrozenDefaultPlanningResult planning={path.projection.defaultPlanning} />
        </SurfaceCard>
      ))}
    </section>
  );
}

export function EvidenceWorkbenchView({
  projection,
  runId,
  watchpoints,
  active = true,
  selectedClaimKey,
  onChooseClaim,
  feedbackState,
  onCommentChange,
  onSaveFeedback,
  targetFeedbackTarget,
  targetFeedbackState,
  targetFeedbackSaving,
  onChooseFeedbackTarget,
  onTargetRatingChange,
  onTargetCommentChange,
  onSaveTargetFeedback,
}: {
  projection: FormalSandboxResultProjection;
  runId?: string;
  active?: boolean;
  watchpoints?: FormalRunWatchpoints;
  selectedClaimKey: string | null;
  onChooseClaim: (key: string) => void;
  feedbackState: FeedbackState;
  onCommentChange: (comment: string) => void;
  onSaveFeedback: (rating: Rating) => void;
  targetFeedbackTarget: FeedbackTarget | null;
  targetFeedbackState: TargetedFeedbackState;
  targetFeedbackSaving: boolean;
  onChooseFeedbackTarget: (target: FeedbackTarget | null) => void;
  onTargetRatingChange: (rating: TargetedRating) => void;
  onTargetCommentChange: (comment: string) => void;
  onSaveTargetFeedback: () => void;
}) {
  const [drawerClaim, setDrawerClaim] = useState<string | null>(null);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setDrawerClaim(null);
  }
  const claim = projection.claims.find((item) => item.key === selectedClaimKey);
  const highlightedStepKeys = new Set(claim?.supportingStepKeys ?? []);
  const selectedKeys = new Set([
    ...(claim?.supportingStepKeys ?? []),
    ...(claim?.participantKeys ?? []),
    ...(claim?.relationshipKeys ?? []),
  ]);
  const feedbackIsOpen = (target: FeedbackTarget) =>
    targetFeedbackTarget?.targetType === target.targetType &&
    targetFeedbackTarget.targetKey === target.targetKey;
  const renderTargetFeedback = (target: FeedbackTarget) =>
    feedbackIsOpen(target) ? (
      <TargetedFeedbackPanel
        targetType={target.targetType}
        targetKey={target.targetKey}
        targetLabel={target.targetLabel}
        state={targetFeedbackState}
        onRatingChange={onTargetRatingChange}
        onCommentChange={onTargetCommentChange}
        onSave={onSaveTargetFeedback}
        saving={targetFeedbackSaving}
      />
    ) : null;
  const toggleTargetFeedback = (target: FeedbackTarget) =>
    onChooseFeedbackTarget(feedbackIsOpen(target) ? null : target);

  return (
    <section className="mx-auto w-full min-w-0 max-w-7xl overflow-x-hidden px-4 py-6 sm:px-8 sm:py-10">
      {/* V9 Observatory Result Header */}
      <MonolithCard innerClassName="p-6 sm:p-8">
        <header
          id="run-result-overview"
          tabIndex={-1}
          className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
        >
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--astral-gold)]">
              EPHEMERIS RESULT · 推演结果工作台
            </p>
            <h2
              className="astral-ink-moonlight text-2xl font-normal tracking-[0.03em] sm:text-3xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              未来走向与关键判断
            </h2>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <EpistemicSigil state="simulation">
                {projection.claims.length} 条条件结论
              </EpistemicSigil>
              <EpistemicSigil state="simulation">
                {projection.steps.length} 个演变节点
              </EpistemicSigil>
              <EpistemicSigil state="hypothesis">
                {1 + (projection.strategyPaths?.length ?? 0)} 条对比路径
              </EpistemicSigil>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink
              href="/app/new/intake"
              variant="eclipse"
              className="!min-h-11 !px-5 !text-xs sm:!w-auto"
            >
              <span aria-hidden="true" className="text-[var(--astral-gold)]">
                ✦
              </span>
              <span>再推演一个问题</span>
            </ButtonLink>
            <ButtonLink
              href="/app/archive"
              variant="horizon"
              className="!min-h-11 !px-4 !text-xs sm:!w-auto"
            >
              历史推演
            </ButtonLink>
          </div>
        </header>
      </MonolithCard>

      <ResultSectionNavigation />

      {/* Section 1: Core Conclusions with Champagne Causal Highlight */}
      <section id="run-result-evidence" tabIndex={-1} aria-label="核心推演结论" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--astral-gold-dim)]">
              CONDITIONAL CLAIMS · 条件结论（点击可联动下方时间线）
            </p>
            <h2
              className="mt-1 text-xl font-normal text-[var(--astral-platinum)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              核心结论
            </h2>
          </div>
          {selectedClaimKey ? (
            <button
              type="button"
              onClick={() => onChooseClaim("")}
              className="text-xs tracking-[0.06em] text-[var(--astral-gold)] underline-offset-4 hover:underline"
            >
              清除高亮联动
            </button>
          ) : null}
        </div>

        {projection.claims.length ? (
          <div className="grid gap-4 md:grid-cols-3">
            {projection.claims.slice(0, 6).map((item, index) => {
              const isSelected = selectedClaimKey === item.key;
              const target: FeedbackTarget = { targetType: "claim", targetKey: item.key, targetLabel: item.statement };
              return (
                <article
                  key={item.key}
                  data-selected={isSelected}
                  className="flex min-w-0 cursor-pointer flex-col justify-between gap-4 border p-5 transition motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--astral-gold)]"
                  style={{
                    clipPath: "var(--astral-chamfer-sm)",
                    borderColor: isSelected ? "var(--astral-gold)" : "var(--astral-hair)",
                    background: isSelected
                      ? "linear-gradient(180deg, rgba(238, 209, 151, 0.1) 0%, rgba(11, 16, 32, 0.86) 100%)"
                      : "var(--astral-glass-2)",
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] tracking-[0.16em] text-[var(--astral-gold)]">
                        结论 0{index + 1}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--astral-blue)]">△ 模拟</span>
                    </div>
                    <h3
                      className="text-base font-normal leading-snug text-[var(--astral-platinum)]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      <button type="button" aria-pressed={isSelected} className="text-left" onClick={() => onChooseClaim(item.key)}>
                        {item.statement}
                      </button>
                    </h3>
                    <p className="text-xs leading-6 text-[var(--astral-silver)]">
                      {item.uncertainty}
                    </p>
                  </div>
                  <Button
                    variant="horizon"
                    className="!min-h-10 !w-auto self-start !px-3.5 !text-xs"
                    onClick={(event) => {
                      event.stopPropagation();
                      onChooseClaim(item.key);
                      setDrawerClaim(item.key);
                    }}
                  >
                    展开结论依据
                  </Button>
                  <div>
                    <button type="button" aria-expanded={feedbackIsOpen(target)} onClick={() => toggleTargetFeedback(target)} className="min-h-11 text-sm text-[var(--astral-gold)]">
                      {feedbackIsOpen(target) ? "收起评价" : "反馈这条结论"}
                    </button>
                    {renderTargetFeedback(target)}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[var(--astral-silver)]">
            本次推演未生成单独结论卡，可以直接查看下方演变时间线。
          </p>
        )}
      </section>

      {/* Section 2: Alternative Strategy Paths (if any) */}
      {projection.strategyPaths?.length ? (
        <div className="mt-8">
          <StrategyPathsCard paths={projection.strategyPaths} />
        </div>
      ) : null}

      <CelestialDivider className="mt-10" />

      {/* Section 3: Evolution Timeline */}
      <section id="run-result-timeline" tabIndex={-1} className="mt-6 scroll-mt-6">
        <LifeTimeline
          projection={projection}
          runId={runId}
          watchpoints={watchpoints}
          active={active}
          highlightedStepKeys={highlightedStepKeys}
        />
      </section>

      {/* Section 4: Calibration Feedback */}
      <FeedbackPanel
        state={feedbackState}
        onCommentChange={onCommentChange}
        onSave={onSaveFeedback}
      />

      {/* Section 5: Advanced / Audit details tucked cleanly out of the way */}
      <details
        id="run-result-inputs"
        tabIndex={-1}
        className="mt-8 scroll-mt-6 border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] p-5"
      >
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm text-[var(--astral-silver)] hover:text-[var(--astral-platinum)]">
          <span>查看完整推演依据、人物关系与高级明细（选看）</span>
          <span aria-hidden="true" className="font-mono text-[11px] tracking-[0.14em] text-[var(--astral-ash)]">
            LEDGER ▾
          </span>
        </summary>
        <div className="mt-5 space-y-6 border-t border-[var(--astral-hair)] pt-5">
          <div className="grid gap-4 md:grid-cols-2">
            <SurfaceCard className="p-4">
              <EpistemicSigil state="reality">你提供的现实信息</EpistemicSigil>
              {projection.facts.map((item) => (
                <p key={item.key} className="mt-2.5 text-sm text-[var(--astral-silver)]">
                  {item.statement}
                </p>
              ))}
            </SurfaceCard>
            <SurfaceCard className="p-4">
              <EpistemicSigil state="hypothesis">推演中的模拟假设</EpistemicSigil>
              {projection.assumptions.map((item) => (
                <p key={item.key} className="mt-2.5 text-sm text-[var(--astral-silver)]">
                  {item.statement}
                </p>
              ))}
            </SurfaceCard>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--astral-gold)]">
                参与角色与关系
              </h3>
              {projection.participants.map((item) => {
                const target: FeedbackTarget = {
                  targetType: "agent",
                  targetKey: item.key,
                  targetLabel: item.label,
                };
                return (
                  <div key={item.key} className="mt-3">
                    <p
                      className={
                        selectedKeys.has(item.key)
                          ? "text-sm text-[var(--astral-gold)]"
                          : "text-sm text-[var(--astral-platinum)]"
                      }
                    >
                      {item.label}
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleTargetFeedback(target)}
                      className="mt-1 text-xs text-[var(--astral-gold-dim)] underline-offset-4 hover:text-[var(--astral-gold)] hover:underline"
                    >
                      {feedbackIsOpen(target) ? "收起评价" : "评价角色准确度"}
                    </button>
                    {renderTargetFeedback(target)}
                  </div>
                );
              })}
              {projection.relationships.map((edge) => {
                const target: FeedbackTarget = { targetType: "relation_edge", targetKey: edge.key, targetLabel: edge.label };
                return <div key={edge.key} className="mt-3">
                  <p>{edge.label}</p>
                  <button type="button" aria-expanded={feedbackIsOpen(target)} className="min-h-11 text-sm text-[var(--astral-gold)]" onClick={() => toggleTargetFeedback(target)}>
                    {feedbackIsOpen(target) ? "收起评价" : "评价这段关系"}
                  </button>
                  {renderTargetFeedback(target)}
                </div>;
              })}
            </div>
            <div>
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--astral-gold)]">
                模拟步骤明细
              </h3>
              {projection.steps.map((item) => (
                <p
                  key={item.key}
                  data-supporting-event={highlightedStepKeys.has(item.key)}
                  className={`mt-2 border p-3 text-sm ${
                    selectedKeys.has(item.key)
                      ? "border-[var(--astral-gold)] bg-[var(--astral-gold-soft)] text-[var(--astral-platinum)]"
                      : "border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] text-[var(--astral-silver)]"
                  }`}
                >
                  <strong className="font-normal text-[var(--astral-gold)]">
                    步骤 {item.order}：
                  </strong>
                  {item.label}
                </p>
              ))}
            </div>
          </div>

          <FrozenUsedCorrections receipt={projection.usedCorrections} steps={projection.steps} />
          <FrozenRealityProfileCard profile={projection.realityProfile} />
          <DigitalLifeModelCard model={projection.digitalLifeModel} />
          <FrozenSymbolicResult
            lens={projection.symbolicLens}
            planningHypothesisActive={projection.defaultPlanning?.frozenHypothesis?.status === "active"}
          />
          <FrozenDefaultPlanningResult planning={projection.defaultPlanning} />
          <ResourceChangeCard changes={projection.resourceChanges} />
          <RelationshipChangeLedger projection={projection} />
          <FrozenEnvironmentConditions projection={projection} />
          <FrozenWorldGuards
            observations={projection.guardObservations}
            steps={projection.steps}
            ruleLabels={Object.fromEntries(
              projection.digitalLifeModel?.rules.map((rule, index) => [
                rule.key,
                `行动 ${index + 1} · ${actionLabel(rule.actionType)}`,
              ]) ?? [],
            )}
          />
        </div>
      </details>

      <p className="mt-6 text-xs text-[var(--astral-ash)]">
        ✦ 推演基于你当前提供的信息生成，用于理清思路与提前准备，不代表现实必然结果。
      </p>

      {active && drawerClaim ? (
        <EvidenceDetailDrawer
          key={drawerClaim}
          projection={projection}
          claimKey={drawerClaim}
          onClose={() => setDrawerClaim(null)}
        />
      ) : null}
    </section>
  );
}

function ResultEvidenceForRun({
  projection,
  runId,
  watchpoints,
  active,
}: {
  projection: FormalSandboxResultProjection;
  runId: string;
  watchpoints?: FormalRunWatchpoints;
  active: boolean;
}) {
  const [selectedClaimKey, setSelectedClaimKey] = useState<string | null>(null);
  const [feedbackState, dispatch] = useReducer(feedbackReducer, initialFeedbackState);
  const [targetFeedbackTarget, setTargetFeedbackTarget] = useState<FeedbackTarget | null>(null);
  const [targetFeedbackState, dispatchTargetFeedback] = useReducer(
    targetedFeedbackReducer,
    initialTargetedFeedbackState,
  );
  const [targetFeedbackSaving, setTargetFeedbackSaving] = useState(false);
  const targetSaveInFlight = useRef(false);

  const save = async (rating: Rating) => {
    dispatch({ type: "save_started" });
    try {
      const result = await createFormalSandboxClient().feedback(runId, {
        rating,
        comment: feedbackState.comment,
        idempotencyKey: crypto.randomUUID(),
      });
      dispatch(result.ok ? { type: "save_succeeded", rating } : { type: "save_failed" });
    } catch {
      dispatch({ type: "save_failed" });
    }
  };

  const chooseFeedbackTarget = (target: FeedbackTarget | null) => {
    setTargetFeedbackTarget(target);
    dispatchTargetFeedback({ type: "target_changed" });
  };

  const saveTargetFeedback = async () => {
    if (!targetFeedbackTarget || !targetFeedbackState.rating || targetSaveInFlight.current) return;
    targetSaveInFlight.current = true;
    setTargetFeedbackSaving(true);
    dispatchTargetFeedback({ type: "save_started" });
    try {
      const result = await createFormalSandboxClient().feedback(runId, {
        targetType: targetFeedbackTarget.targetType,
        targetKey: targetFeedbackTarget.targetKey,
        rating: targetFeedbackState.rating,
        comment: targetFeedbackState.comment,
        idempotencyKey: crypto.randomUUID(),
      });
      dispatchTargetFeedback(result.ok ? { type: "save_succeeded" } : { type: "save_failed" });
    } catch {
      dispatchTargetFeedback({ type: "save_failed" });
    } finally {
      targetSaveInFlight.current = false;
      setTargetFeedbackSaving(false);
    }
  };

  return (
    <>
      <EvidenceWorkbenchView
        projection={projection}
        active={active}
        runId={runId}
        watchpoints={watchpoints}
        selectedClaimKey={selectedClaimKey}
        onChooseClaim={(key) => setSelectedClaimKey(key || null)}
        feedbackState={feedbackState}
        onCommentChange={(comment) => dispatch({ type: "comment_changed", comment })}
        onSaveFeedback={(rating) => void save(rating)}
        targetFeedbackTarget={targetFeedbackTarget}
        targetFeedbackState={targetFeedbackState}
        targetFeedbackSaving={targetFeedbackSaving}
        onChooseFeedbackTarget={chooseFeedbackTarget}
        onTargetRatingChange={(rating) => dispatchTargetFeedback({ type: "rating_changed", rating })}
        onTargetCommentChange={(comment) =>
          dispatchTargetFeedback({ type: "comment_changed", comment })
        }
        onSaveTargetFeedback={() => void saveTargetFeedback()}
      />
      <details className="mx-auto my-4 max-w-5xl border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] p-5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm text-[var(--astral-silver)] hover:text-[var(--astral-platinum)]">
          <span>换个假设再试一次（高级分支）</span>
          <span aria-hidden="true" className="font-mono text-[11px] tracking-[0.14em] text-[var(--astral-ash)]">
            FORK ▾
          </span>
        </summary>
        <div className="mt-4 space-y-4">
          <ForkWorkbench key={runId} parent={formalForkParent(projection)} />
          <Link
            href={`/app/start?revise_run=${encodeURIComponent(runId)}`}
            className="inline-flex min-h-10 items-center text-xs tracking-[0.08em] text-[var(--astral-gold)] underline underline-offset-4 hover:text-[var(--astral-gold-core)]"
          >
            在原假设基础上修订并重跑 →
          </Link>
        </div>
      </details>
    </>
  );
}

export function ResultWorkbench({
  projection,
  runId,
  active = true,
}: {
  projection: FormalSandboxResultProjection;
  runId: string;
  active?: boolean;
}) {
  const [watchpointState, setWatchpointState] = useState<{
    runId: string;
    points?: FormalRunWatchpoints;
  } | null>(null);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!active) return;
    function showAnchor() {
      const id = window.location.hash.slice(1);
      if (!["run-result-overview", "run-result-timeline", "run-result-evidence", "run-result-inputs", "run-outcome-observations"].includes(id)) return;
      const element = main.current?.querySelector<HTMLElement>(`#${id}`);
      if (!element) return;
      const details = element.closest("details");
      if (details) details.open = true;
      element.scrollIntoView({ block: "start" });
    }
    const frame = window.requestAnimationFrame(showAnchor);
    window.addEventListener("hashchange", showAnchor);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("hashchange", showAnchor); };
  }, [active, runId]);
  return (
    <main id="main-content" ref={main}>
      {projection.accountBasis && <AccountBasisDetails basis={projection.accountBasis} />}
      <CosmicSimulationStage key={runId} active={active} projection={projection} runId={runId} />
      <div className="px-3 sm:px-6">
      <ResultEvidenceForRun
        key={runId}
        active={active}
        projection={projection}
        runId={runId}
        watchpoints={watchpointState?.runId === runId ? watchpointState.points : undefined}
      />
      <details open className="mx-auto mb-10 max-w-5xl border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] p-5">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm text-[var(--astral-silver)] hover:text-[var(--astral-platinum)]">
          <span>记录现实后续进展（回访观察）</span>
          <span aria-hidden="true" className="font-mono text-[11px] tracking-[0.14em] text-[var(--astral-ash)]">
            OBSERVE ▾
          </span>
        </summary>
        <div id="run-outcome-observations" tabIndex={-1} className="mt-4 scroll-mt-6">
          <OutcomeObservations
            runId={runId}
            result={projection}
            onWatchpoints={setWatchpointState}
          />
        </div>
      </details>
      </div>
    </main>
  );
}

export function ResultLoading() {
  return (
    <section className="mx-auto max-w-4xl py-12">
      <MonolithCard innerClassName="p-6">
        <p role="status" className="text-sm text-[var(--astral-silver)]">
          正在校准推演结果…
        </p>
      </MonolithCard>
    </section>
  );
}

export function ResultEmpty() {
  return (
    <section className="mx-auto max-w-4xl py-12">
      <MonolithCard innerClassName="p-6">
        <p role="alert" className="text-sm text-[var(--astral-silver)]">
          请从历史推演中选择一条记录，或发起一次新推演。
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/app/new/intake" variant="eclipse" className="!w-auto">
            ✦ 新建推演
          </ButtonLink>
          <ButtonLink href="/app/archive" variant="horizon" className="!w-auto">
            查看历史推演
          </ButtonLink>
        </div>
      </MonolithCard>
    </section>
  );
}

export type ResultSurfaceState =
  | ResultRequestState<FormalSandboxResultProjection>
  | { phase: "loading"; runId: null };

export function ResultSurface({
  runId,
  state,
  onRetry,
}: {
  runId: string | null;
  state: ResultSurfaceState;
  onRetry: () => void;
}) {
  const ready =
    runId && state.runId === runId && state.phase === "ready"
      ? { runId, projection: state.projection }
      : null;
  const [lastReady, setLastReady] = useState(ready);
  if (ready && (lastReady?.runId !== ready.runId || lastReady.projection !== ready.projection)) {
    setLastReady(ready);
  }
  const retained = ready ?? lastReady;
  return (
    <>
      <div hidden={Boolean(ready)}>
        {!runId ? (
          <ResultEmpty />
        ) : state.runId !== runId || state.phase === "loading" ? (
          <ResultLoading />
        ) : state.phase === "error" ? (
          <section className="mx-auto max-w-4xl py-12">
            <MonolithCard innerClassName="p-6">
              <p role="alert" className="text-sm text-[var(--astral-crimson)]">
                {state.message}
              </p>
              <Button onClick={onRetry} variant="eclipse" className="mt-5 !w-auto">
                重新加载
              </Button>
            </MonolithCard>
          </section>
        ) : null}
      </div>
      <div hidden={!ready}>
        {retained ? (
          <ResultWorkbench
            active={Boolean(ready)}
            projection={retained.projection}
            runId={retained.runId}
          />
        ) : null}
      </div>
    </>
  );
}
