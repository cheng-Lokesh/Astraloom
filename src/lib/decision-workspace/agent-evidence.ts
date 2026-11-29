import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";

type ResultPath = Pick<FormalSandboxResultProjection, "participants" | "steps" | "claims">;
export type EvidenceQuestion = { agentId: string; message: string; tone: "温和试探" | "直接亮底牌" | "情感共鸣" };

const introductions: Record<EvidenceQuestion["tone"], string> = {
  温和试探: "可以先看这位人物在模拟中参与了什么。",
  直接亮底牌: "本轮推演留下了以下可核对的记录。",
  情感共鸣: "如果你想理解这段互动，可以回看以下模拟事件。",
};

function bigrams(value: string) {
  const plain = value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return new Set(Array.from({ length: Math.max(0, plain.length - 1) }, (_, index) => plain.slice(index, index + 2)));
}

export function answerFromRunEvidence(path: ResultPath, question: EvidenceQuestion) {
  const person = path.participants.find(item => item.key === question.agentId);
  if (!person) return null;
  const terms = bigrams(question.message);
  const events = path.steps.filter(step => step.participantKeys.includes(person.key)).map(step => ({
    step, relevance: [...bigrams(step.label)].filter(token => terms.has(token)).length,
  })).sort((left, right) => right.relevance - left.relevance || left.step.order - right.step.order);
  const relevant = events.filter(item => item.relevance > 0).slice(0, 3);
  const statements = relevant.length ? relevant : events.slice(0, 2);
  const evidenceStepKeys = statements.map(({ step }) => step.key);
  if (!statements.length) return {
    reply: `这条路径没有记录「${person.label}」参与的模拟事件。可以选择其他人物或路径。`,
    evidenceStepKeys,
  };
  return {
    reply: [
      relevant.length ? introductions[question.tone] : "没有找到直接回答这个问题的记录。这里是与这位人物有关的模拟事件。",
      ...statements.map(({ step }) => `• ${step.label}`),
      "这些是条件模拟记录。对方在现实中的想法仍需核实。",
    ].join("\n"),
    evidenceStepKeys,
  };
}
