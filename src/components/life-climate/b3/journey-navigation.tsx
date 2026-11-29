"use client";
import { Button } from "@/components/ui-foundation";

export const journeySteps = [
  { key: "time", label: "配置时间" },
  { key: "source", label: "核对来源" },
  { key: "conditions", label: "编辑路径条件" },
  { key: "confirm", label: "确认运行" },
  { key: "results", label: "查看结果" },
] as const;
export type JourneyStep = typeof journeySteps[number]["key"];

export function JourneyNavigation({ current, hasResults, hasSource, recoveryLocked = false, onChange }: {
  current: JourneyStep; hasResults: boolean; hasSource: boolean; recoveryLocked?: boolean; onChange(step: JourneyStep): void;
}) {
  return <nav aria-label="长期对照步骤" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
    {journeySteps.map((step, index) => <Button key={step.key} type="button"
      variant={current === step.key ? "accent" : "secondary"}
      className="min-h-11 whitespace-normal px-3 py-3 text-left text-sm"
      aria-current={current === step.key ? "step" : undefined}
      aria-controls={`b3-step-${step.key}`} disabled={recoveryLocked && step.key !== "results" || step.key === "results" && !hasResults || (step.key === "conditions" || step.key === "confirm") && !hasSource}
      onClick={() => onChange(step.key)}>{index + 1} {step.label}</Button>)}
  </nav>;
}
