import type { LifeClimateB3Horizon, LifeClimateB3Request } from "@/lib/life-climate/b3/contracts";

export function PendingRequestSummary({ request }: { request: LifeClimateB3Request }) {
  const rules = [...request.model.commonRules, ...request.model.alternatives.flatMap(path => path.rules)];
  return <section aria-label="已锁定原请求摘要" className="rounded-md border border-[var(--mf-border)] bg-[var(--mf-surface-soft)] p-4">
    <h2 className="text-xl font-semibold">这次恢复的是哪一份请求？</h2>
    <p className="mt-3 text-sm leading-7">以下内容来自已锁定的原请求，精确重试会沿用这一份内容。</p>
    <dl className="mt-4 grid gap-4 text-sm leading-7 sm:grid-cols-2">
      <div><dt className="text-[var(--text-secondary)]">时间与粒度</dt><dd>{request.horizon === "1_year" ? "一年 · 四个季度" : request.horizon === "3_years" ? "三年 · 三个年度" : "五年 · 五个年度"}</dd></div>
      <div><dt className="text-[var(--text-secondary)]">固定对照与备选</dt><dd>不增加新变化条件的对照 / {request.model.alternatives.map(path => path.label).join(" / ")}</dd></div>
      <div><dt className="text-[var(--text-secondary)]">来源</dt><dd>冻结资料版本 {request.profileRevision}；{request.confirmation.reviewedSource ? "原请求已确认来源" : "原请求未确认来源"}</dd></div>
      <div><dt className="text-[var(--text-secondary)]">已提交的条件</dt><dd>{rules.length} 条规则 · {request.model.resources.length} 项资源 · {request.model.assumptions.length} 项假设</dd></div>
    </dl>
    <ul className="mt-3 space-y-2 text-sm leading-7">{rules.map(rule => <li key={rule.id}>{rule.label}</li>)}</ul>
  </section>;
}

export function ConfirmationSummary({ horizon, paths, reviewed, sourceTotal, confirmed, confirmationTotal, ruleCount, editorDirty }: {
  horizon: LifeClimateB3Horizon; paths: string[]; reviewed: number; sourceTotal: number;
  confirmed: number; confirmationTotal: number; ruleCount: number; editorDirty: boolean;
}) {
  return <section aria-label="本次对照确认摘要" className="rounded-md border border-[var(--mf-border)] bg-[var(--mf-surface-soft)] p-4">
    <h2 className="text-xl font-semibold">这次将比较哪些条件？</h2>
    <dl className="mt-4 grid gap-4 text-sm leading-7 sm:grid-cols-2">
      <div><dt className="text-[var(--text-secondary)]">时间与粒度</dt><dd>{horizon === "1_year" ? "一年 · 四个季度" : horizon === "3_years" ? "三年 · 三个年度" : "五年 · 五个年度"}</dd></div>
      <div><dt className="text-[var(--text-secondary)]">固定对照与备选</dt><dd>不增加新变化条件的对照 / {paths.join(" / ")}</dd></div>
      <div><dt className="text-[var(--text-secondary)]">来源复核</dt><dd>已核对 {reviewed} / {sourceTotal} 项</dd></div>
      <div><dt className="text-[var(--text-secondary)]">独立确认</dt><dd>已确认 {confirmed} / {confirmationTotal} 项；共 {ruleCount} 条条件</dd></div>
    </dl>
    <p className="mt-4 text-sm leading-7 text-[var(--evidence-gold)]">改动资源、路径、规则或时间后，需要重新确认。未知不会按零补入，历史结果不会被本次修改覆盖。</p>
    {editorDirty && <p className="mt-3 text-sm leading-7">还有未加入的资源或条件修改。请返回“编辑路径条件”，加入内容或放弃这份未加入的修改。</p>}
  </section>;
}
