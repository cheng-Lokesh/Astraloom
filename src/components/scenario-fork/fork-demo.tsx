"use client";

import { useState } from "react";
import { Button } from "@/components/ui-foundation";
import { ForkWorkbench } from "./fork-workbench";
import type { DemoPair, ForkDraft, ForkParent } from "./fork-view-state";

const SCALE = BigInt(1_000_000);
export function demoQuantity(value: string): bigint { const [whole, fraction = ""] = value.split("."); return BigInt(whole) * SCALE + BigInt(fraction.padEnd(6, "0")); }
export function demoQuantityLabel(value: bigint): string { const negative = value < 0; const absolute = negative ? -value : value; const fraction = String(absolute % SCALE).padStart(6, "0").replace(/0+$/, ""); return `${negative ? "−" : ""}${absolute / SCALE}${fraction ? `.${fraction}` : ""}`; }

export function forkDemoParent(long: boolean): ForkParent {
  return { label: long ? "搬近父母的三年条件示例" : "30天照护安排条件示例", windowLabel: long ? "三年 · 每年条件保持相同" : "30天 · 共4次", sourceLabel: "虚构示例快照，与账户无关", preserved: long ? ["初始储备60000元、保留底线30000元", "每年净流入24000元、第一年一次费用20000元", "真实报价和家庭成员意见保持未知"] : ["假设次数4次不变", "初始储备60000元、保留底线30000元", "真实报价、服务可用性和照护效果保持未知"], fields: [{ key: "example-amount", label: long ? "新增年度支出假设" : "照护单价假设", value: long ? "12000" : "200", unit: long ? "元 / 年" : "元 / 次", kind: "number", explanation: "本人为示例声明的数量假设，没有真实报价。" }] };
}

export function calculateForkDemo(long: boolean, draft: ForkDraft): DemoPair {
  const parent = forkDemoParent(long); const baselineAmount = demoQuantity(parent.fields[0].value!); const branchAmount = demoQuantity(draft.value); const count = BigInt(long ? 3 : 4);
  const baseline = baselineAmount * count, branch = branchAmount * count, change = branch - baseline;
  const available = demoQuantity(long ? "112000" : "60000"), minimum = demoQuantity("30000");
  const remainder = (amount: bigint) => available - amount >= minimum ? `${demoQuantityLabel(available - amount)} 元` : "低于保留底线，不推断可执行余额";
  const common = { parent: parent.label, window: parent.windowLabel, boundary: parent.preserved.join("；") };
  return { scope: "independent_example", baseline: { ...common }, branch: { ...common }, rows: [
    { label: parent.fields[0].label, baseline: `${demoQuantityLabel(baselineAmount)} ${parent.fields[0].unit}`, branch: `${demoQuantityLabel(branchAmount)} ${parent.fields[0].unit}`, difference: `${demoQuantityLabel(branchAmount - baselineAmount)} ${parent.fields[0].unit}` },
    { label: long ? "固定年度数" : "固定次数", baseline: String(count), branch: String(count), difference: "未改变" },
    { label: "按假设需要的金额", baseline: `${demoQuantityLabel(baseline)} 元`, branch: `${demoQuantityLabel(branch)} 元`, difference: `${demoQuantityLabel(change)} 元（算术差异）` },
    { label: "按示例条件计算的储备", baseline: remainder(baseline), branch: remainder(branch), difference: "需同时满足同一保留底线" },
    { label: "现实费用与关系变化", baseline: "未知", branch: "未知", difference: "未推断现实改善" },
  ], derivation: long ? `三年条件保持不变：初始60000 + 每年净流入24000 × 3 − 一次费用20000 − 年度支出 × 3。唯一改动是年度支出，需求金额变化为 ${demoQuantityLabel(change)} 元。` : `假设次数固定为4：原条件 ${demoQuantityLabel(baselineAmount)} × 4 = ${demoQuantityLabel(baseline)} 元；新条件 ${demoQuantityLabel(branchAmount)} × 4 = ${demoQuantityLabel(branch)} 元。差异只来自单价假设，不等于现实节省。` };
}

export function ForkDemo() {
  const [long, setLong] = useState(false);
  return <main className="space-y-5 py-4"><header className="space-y-3"><p className="text-xs text-[var(--evidence-gold)]">独立示例 · 不读取、不保存账户资料</p><h1 className="text-3xl font-semibold">试着只改一个条件</h1><p className="max-w-prose text-sm leading-7 text-[var(--text-secondary)]">这里用虚构条件演示分支编辑、独立确认和差异查看。结果仅为浏览器内的算术说明，不是正式推演。</p></header><nav aria-label="分支示例类型" className="flex flex-wrap gap-3"><Button variant={long ? "secondary" : "accent"} aria-pressed={!long} onClick={() => setLong(false)}>近期30天示例</Button><Button variant={long ? "accent" : "secondary"} aria-pressed={long} onClick={() => setLong(true)}>长期三年示例</Button></nav><ForkWorkbench key={String(long)} parent={forkDemoParent(long)} demo={draft => calculateForkDemo(long, draft)} /></main>;
}
