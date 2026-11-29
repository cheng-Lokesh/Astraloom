import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import type { ResultRequestState } from "@/lib/formal-sandbox/result-request-gate";
import {
  activateClaimFromKeyboard,
  EvidenceWorkbenchView,
  FeedbackPanel,
  feedbackReducer,
  initialFeedbackState,
  initialTargetedFeedbackState,
  ResultSurface,
} from "./result-workbench";

const projection: FormalSandboxResultProjection = {
  participants: [
    { key: "person-1", label: "Scenario owner", role: "scenario decision maker" },
    { key: "person-2", label: "Frozen participant", role: "frozen participant" },
  ],
  relationships: [{ key: "relation-1", fromPersonKey: "person-1", toPersonKey: "person-2", label: "professional" }],
  facts: [{ key: "fact-1", statement: "Confirmed relationship evidence", boundary: "user_provided_fact" }],
  assumptions: [{ key: "assumption-1", statement: "Conditions may remain stable.", boundary: "system_assumption" }],
  realityProfile: {
    status: "frozen",
    revision: 7,
    facts: [{ key: "fact-1", label: "人生气候", statement: "当前生活节奏正在调整", evidenceSummary: "本人在 Reality Profile 中记录" }],
    assumptions: [{ key: "assumption-1", label: "资源", statement: "下月可能有项目变化", evidenceSummary: "本人明确提交的待验证假设" }],
    unknowns: [{ key: "unknown-1", label: "约束" }],
    structuredResources: [],
    structuredConstraints: [],
    worldVariables: [],
  },
  resourceChanges: [],
  steps: [{ key: "step-1", order: 1, label: "record observation", kind: "sandbox_simulation", boundary: "simulation_step", participantKeys: ["person-1", "person-2"], relationshipKeys: ["relation-1"] }],
  claims: [{ key: "claim-1", statement: "Conditional conclusion", uncertainty: "Not a guarantee", boundary: "conditional_claim", stepKeys: ["step-1"], supportingStepKeys: ["step-1"], participantKeys: ["person-1", "person-2"], relationshipKeys: ["relation-1"] }],
};

const noAction = () => undefined;
const workbench = (selectedClaimKey: string | null = null, feedbackState = initialFeedbackState) => createElement(EvidenceWorkbenchView, {
  projection,
  selectedClaimKey,
  onChooseClaim: noAction,
  feedbackState,
  onCommentChange: noAction,
  onSaveFeedback: noAction,
  targetFeedbackTarget: null,
  targetFeedbackState: initialTargetedFeedbackState,
  targetFeedbackSaving: false,
  onChooseFeedbackTarget: noAction,
  onTargetRatingChange: noAction,
  onTargetCommentChange: noAction,
  onSaveTargetFeedback: noAction,
});

describe("M2.2 Result components and controllers", () => {
  it("renders only the safe frozen Reality Profile classification and simulation projection", () => {
    const html = renderToStaticMarkup(workbench());

    expect(html).toContain("本次使用的背景资料");
    expect(html).toContain("已知事实");
    expect(html).toContain("推演假设");
    expect(html).toContain("待确认项");
    expect(html).toContain("你提供的现实信息");
    expect(html).toContain("推演中的模拟假设");
    expect(html).toContain("Confirmed relationship evidence");
    expect(html).toContain("Conditions may remain stable.");
    expect(html).toContain("模拟步骤明细");
    expect(html).toContain("核心结论");
    expect(html).toContain("当前生活节奏正在调整");
    expect(html).toContain("下月可能有项目变化");
    expect(html).toContain("约束");
    expect(html).toContain("Conditional conclusion");
    expect(html).not.toMatch(/private-ref|world_event_v2_|claim_v2_|[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
  });

  it("activates Claim linkage from Enter or Space and renders only direct support as selected", () => {
    const choose = vi.fn();
    expect(activateClaimFromKeyboard("Enter", "claim-1", choose)).toBe(true);
    expect(activateClaimFromKeyboard(" ", "claim-1", choose)).toBe(true);
    expect(activateClaimFromKeyboard("Escape", "claim-1", choose)).toBe(false);
    expect(choose).toHaveBeenCalledTimes(2);

    const html = renderToStaticMarkup(workbench("claim-1"));
    expect(html).toContain('data-selected="true"');
    expect(html.match(/data-supporting-event="true"/g)).toHaveLength(1);
  });

  it("renders all feedback choices and preserves the note after a failed save", () => {
    const withComment = feedbackReducer(initialFeedbackState, { type: "comment_changed", comment: "Keep this note" });
    const failed = feedbackReducer(withComment, { type: "save_failed" });
    const html = renderToStaticMarkup(createElement(FeedbackPanel, { state: failed, onCommentChange: noAction, onSave: noAction }));

    expect(html).toContain("很有启发");
    expect(html).toContain("部分参考");
    expect(html).toContain("不太符合");
    expect(html).toContain("Keep this note");
    expect(html).toContain("保存失败");
    expect(failed.comment).toBe("Keep this note");
  });

  it("shows a clear My Sandbox next-step CTA only after feedback succeeds", () => {
    const succeeded = feedbackReducer(initialFeedbackState, { type: "save_succeeded", rating: "useful" });
    const failed = feedbackReducer({ ...initialFeedbackState, comment: "Keep this note" }, { type: "save_failed" });
    const successHtml = renderToStaticMarkup(createElement(FeedbackPanel, { state: succeeded, onCommentChange: noAction, onSave: noAction }));
    const failureHtml = renderToStaticMarkup(createElement(FeedbackPanel, { state: failed, onCommentChange: noAction, onSave: noAction }));

    expect(successHtml).toContain('href="/app/dashboard"');
    expect(successHtml).toContain("回到决策总控台");
    expect(failureHtml).not.toContain('href="/app/dashboard"');
    expect(failureHtml).toContain("Keep this note");
  });

  it("renders observable touch, focus, reduced-motion and overflow contracts", () => {
    const html = renderToStaticMarkup(workbench());

    expect(html).toContain("min-h-10");
    expect(html).toContain("focus-visible:outline");
    expect(html).toContain("motion-reduce:transition-none");
    expect(html).toContain("overflow-x-hidden");
  });

  it("renders empty and Run-bound loading states instead of a stale ready projection", () => {
    const ready: ResultRequestState<FormalSandboxResultProjection> = { phase: "ready", runId: "run-a", projection };
    const empty = renderToStaticMarkup(createElement(ResultSurface, { runId: null, state: ready, onRetry: noAction }));
    const switched = renderToStaticMarkup(createElement(ResultSurface, { runId: "run-b", state: ready, onRetry: noAction }));
    const current = renderToStaticMarkup(createElement(ResultSurface, { runId: "run-a", state: ready, onRetry: noAction }));

    expect(empty).toContain("请从历史推演中选择一条记录");
    expect(switched).toContain("正在校准推演结果");
    expect(switched).not.toContain("Conditional conclusion");
    expect(current).toContain("Conditional conclusion");
  });

  it("renders retry only for the current Run error", () => {
    const error: ResultRequestState<FormalSandboxResultProjection> = { phase: "error", runId: "run-a", message: "Unavailable" };
    const html = renderToStaticMarkup(createElement(ResultSurface, { runId: "run-a", state: error, onRetry: noAction }));
    expect(html).toContain("Unavailable");
    expect(html).toContain("重新加载");
  });
});
