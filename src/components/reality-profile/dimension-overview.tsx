"use client";

import type { RealityProfileDraft, RealityProfileField, RealityProfileLifeModelDomains } from "@/lib/reality-profile/profile";
import { Button, StatusBadge } from "@/components/ui-foundation";

type LifeDomain = Exclude<keyof RealityProfileLifeModelDomains, "version">;
export type ProfileDimension = "lifeClimate" | "resources" | "constraints" | "goals" | "values" | "lifeThemes" | "pressures" | "externalVariables" | LifeDomain;
export type ProfileEditorSection = ProfileDimension | "worldInputs";

export const profileDimensions: ReadonlyArray<{ key: ProfileDimension; label: string }> = [
  { key: "lifeClimate", label: "人生气候" }, { key: "resources", label: "资源" },
  { key: "constraints", label: "约束" }, { key: "goals", label: "目标" },
  { key: "values", label: "价值观" }, { key: "lifeThemes", label: "人生主题" },
  { key: "pressures", label: "压力" }, { key: "externalVariables", label: "外部变量" },
  { key: "identity", label: "身份结构" }, { key: "career", label: "职业结构" },
  { key: "wealth", label: "财富结构" }, { key: "relationships", label: "关系生态" },
  { key: "environment", label: "城市与生活环境" }, { key: "lifeStage", label: "人生阶段" },
];

export const profileDimensionGroups: ReadonlyArray<{ key: string; label: string; dimensions: ProfileDimension[] }> = [
  { key: "resources", label: "资源", dimensions: ["resources", "wealth", "constraints"] },
  { key: "relationships", label: "关系", dimensions: ["identity", "relationships"] },
  { key: "life", label: "生活", dimensions: ["career", "environment", "lifeStage", "externalVariables"] },
  { key: "self", label: "自我", dimensions: ["lifeClimate", "goals", "values", "lifeThemes", "pressures"] },
];

export function dimensionFields(profile: RealityProfileDraft, key: ProfileDimension): RealityProfileField[] {
  if (key === "lifeClimate" || key === "resources" || key === "constraints") return [profile[key]];
  if (key === "goals" || key === "values" || key === "lifeThemes" || key === "pressures" || key === "externalVariables") return profile[key];
  return profile.lifeModelDomains[key];
}

export function classificationCounts(fields: readonly RealityProfileField[]) {
  return fields.reduce((counts, field) => ({ ...counts, [field.classification]: counts[field.classification] + 1 }), { fact: 0, assumption: 0, unknown: 0 });
}

export function DimensionOverview({ profile, ready, onSelect }: { profile: RealityProfileDraft; ready: boolean; onSelect: (key: ProfileEditorSection) => void }) {
  const total = classificationCounts(profileDimensions.flatMap(({ key }) => dimensionFields(profile, key)));
  return <div className="mt-6 min-w-0 space-y-6">
    <div className="flex flex-wrap gap-2" aria-label="资料条目分类统计">
      {ready ? <><StatusBadge variant="sourceBacked">事实 {total.fact} 项</StatusBadge><StatusBadge variant="localAssumption">假设 {total.assumption} 项</StatusBadge><StatusBadge>明确未知 {total.unknown} 项</StatusBadge></> : <p className="text-sm text-[var(--text-secondary)]">资料读取完成后显示分类统计。</p>}
    </div>
    <nav aria-label="跳到资料分组" className="grid grid-cols-4 gap-2 sm:max-w-md">
      {profileDimensionGroups.map(group => <a key={group.key} href={`#profile-group-${group.key}`} className="flex min-h-11 items-center justify-center rounded-md border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] px-2 text-sm text-[var(--text-primary)] active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--signal-cyan)]">{group.label}</a>)}
    </nav>
    <div className="grid min-w-0 gap-6 md:grid-cols-2">
      {profileDimensionGroups.map(group => <section key={group.key} id={`profile-group-${group.key}`} className="min-w-0 scroll-mt-6 rounded-lg bg-[var(--panel-glass)] p-4 sm:p-5" aria-labelledby={`profile-heading-${group.key}`}>
        <h2 id={`profile-heading-${group.key}`} className="mb-3 text-lg font-semibold text-[var(--text-primary)]">{group.label}</h2>
        <ul className="divide-y divide-[var(--mf-border)]">
          {group.dimensions.map(key => {
            const dimension = profileDimensions.find(item => item.key === key)!;
            const fields = dimensionFields(profile, key);
            const counts = classificationCounts(fields);
            const description = fields.find(field => field.classification !== "unknown")?.value;
            return <li key={key}><button type="button" disabled={!ready} onClick={() => onSelect(key)} className="group flex min-h-20 w-full min-w-0 flex-col gap-1 rounded px-1 py-4 text-left active:scale-[.99] focus-visible:outline-2 focus-visible:outline-[var(--signal-cyan)] disabled:opacity-50" aria-label={`查看${dimension.label}`}>
              <span className="flex w-full items-center justify-between gap-3 text-sm font-semibold text-[var(--text-primary)]"><span>{dimension.label}</span><span aria-hidden className="text-[var(--signal-cyan)]">查看 →</span></span>
              <span className="line-clamp-2 break-words text-sm leading-6 text-[var(--text-secondary)]">{ready ? description || "明确未知 · 尚未提供可复核描述" : "等待读取"}</span>
              {ready ? <span className="text-xs leading-5 text-[var(--text-secondary)]">事实 {counts.fact} · 假设 {counts.assumption} · 未知 {counts.unknown}</span> : null}
            </button></li>;
          })}
        </ul>
      </section>)}
    </div>
    <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--mf-border)] pt-5">
      <div className="min-w-0 max-w-xl"><h2 className="text-base font-semibold text-[var(--text-primary)]">用于推演的结构化资源</h2><p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">文字“资源”维度记录背景；这里单独核对数值、单位与边界。未知不填成 0，也不会从文字自动生成参数。</p></div>
      <Button variant="secondary" disabled={!ready} onClick={() => onSelect("worldInputs")}>核对结构化资源</Button>
    </section>
  </div>;
}

export function DimensionNavigation({ selected, onSelect, onBack }: { selected: ProfileEditorSection; onSelect: (key: ProfileEditorSection) => void; onBack: () => void }) {
  return <nav aria-label="资料维度导航" className="min-w-0 space-y-3">
    <Button variant="ghost" onClick={onBack} className="w-full lg:justify-start">← 返回完整档案</Button>
    <label className="block text-sm text-[var(--text-secondary)] lg:hidden">切换资料维度<select value={selected} onChange={event => onSelect(event.target.value as ProfileEditorSection)} className="mt-2 min-h-11 w-full rounded-md border border-[var(--mf-border)] bg-[var(--bg-deep-navy)] px-3 text-[var(--text-primary)]">
      {profileDimensions.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}<option value="worldInputs">结构化资源（独立）</option>
    </select></label>
    <div className="hidden space-y-1 lg:block">{[...profileDimensions, { key: "worldInputs" as const, label: "结构化资源（独立）" }].map(item => <Button key={item.key} variant={item.key === selected ? "accent" : "ghost"} onClick={() => onSelect(item.key)} aria-current={item.key === selected ? "page" : undefined} className="w-full justify-start text-left">{item.label}</Button>)}</div>
  </nav>;
}
