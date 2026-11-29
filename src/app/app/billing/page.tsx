"use client";

import { AppShell } from "@/components/app-shell";
import { useLanguage } from "@/components/language-provider";
import { Button, ButtonLink, SurfaceCard } from "@/components/ui-foundation";

export default function BillingPage() {
  const { locale } = useLanguage();
  const chinese = locale === "zh";
  return <AppShell><main className="space-y-6 py-2 text-[var(--text-primary)]">
    <header className="space-y-3"><p className="text-xs text-[var(--text-secondary)]">ASTRALOOM / {chinese ? "费用与额度" : "Costs and usage"}</p><h1 className="text-3xl font-semibold">{chinese ? "运行前先知道费用" : "Understand costs before running"}</h1><p className="max-w-prose text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "费用、可用额度与账单服务尚未接通。这里保留未知，不会显示为免费、零元或已付款。" : "Costs, available credits and billing are not connected yet. Unknown values are not shown as free, zero, or paid."}</p></header>
    <div className="grid gap-5 lg:grid-cols-2">
      <SurfaceCard className="space-y-4 !p-5"><h2 className="text-lg font-semibold">{chinese ? "当前费用与用量" : "Current costs and usage"}</h2><dl className="divide-y divide-[var(--mf-border)] text-sm">{(chinese ? [["方案", "尚未读取"], ["可用额度", "未知"], ["本次预计费用", "未知，开始前需核对"]] : [["Plan", "Not available"], ["Available credits", "Unknown"], ["Estimated cost", "Unknown; check before starting"]]).map(([label,value]) => <div key={label} className="flex flex-wrap justify-between gap-3 py-4"><dt className="text-[var(--text-secondary)]">{label}</dt><dd>{value}</dd></div>)}</dl><Button disabled variant="secondary">{chinese ? "支付与充值暂不可用" : "Payments unavailable"}</Button></SurfaceCard>
      <SurfaceCard className="space-y-4 !p-5"><h2 className="text-lg font-semibold">{chinese ? "账单与付款记录" : "Bills and payment history"}</h2><p className="text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "尚未连接真实账单，无法读取收据、订阅或扣款状态。此页面不会发起扣款。" : "No live billing connection is available to read receipts, subscriptions or charge status. This page does not charge you."}</p><Button disabled variant="secondary">{chinese ? "账单管理暂不可用" : "Billing management unavailable"}</Button><details className="border-t border-[var(--mf-border)] pt-3"><summary className="min-h-11 cursor-pointer py-3 font-semibold">{chinese ? "费用或额度无法确认时怎么办？" : "What if cost or credits cannot be confirmed?"}</summary><p className="text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "保留已填写条件，核对原任务状态后再继续。不要用反复发起新任务来确认是否扣款。" : "Keep your inputs and check the original task status before continuing. Repeated new tasks cannot confirm a charge."}</p></details></SurfaceCard>
    </div>
    <div className="flex flex-wrap gap-3"><ButtonLink variant="secondary" href="/app/settings">{chinese ? "返回设置" : "Back to settings"}</ButtonLink><ButtonLink variant="secondary" href="/app/support">{chinese ? "查看帮助" : "Get help"}</ButtonLink></div>
    <details className="rounded-md border border-[var(--mf-border)] p-5"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{chinese ? "旧版本地解锁演示" : "Legacy local unlock demonstration"}</summary><p className="my-3 text-sm leading-7 text-[var(--text-secondary)]">{chinese ? "演示只改变浏览器内的旧版报告查看状态，不收款，也不改变正式账户额度。" : "This demonstration changes only the legacy report access stored in this browser. It does not charge money or change account credits."}</p><ButtonLink variant="ghost" href="/app/billing/demo">{chinese ? "打开本地演示" : "Open local demonstration"}</ButtonLink></details>
  </main></AppShell>;
}
