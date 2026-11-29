"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import {
  AstralDeductionButton,
  AstralHorizon,
  AstralMasterCard,
  AstralOpticalInput,
} from "@/components/astraloom/launch-controls";

import {
  Button,
  ButtonLink,
  CelestialDivider,
  EpistemicSigil,
} from "@/components/ui-foundation";
import { useProductWorkspace } from "@/lib/product-workspace/store";
import type { SandboxOverview } from "@/lib/sandbox-overview/overview.server";
import { FormalIntakeClient, type PresetKey } from "../new/intake/formal-intake-client";

import { DashboardCurrentModelSummary } from "./current-model-summary";
import { DashboardSymbolicSummary } from "./symbolic-summary";

const scenarios = [
  {
    numeral: "PLATE I",
    tag: "职场选择",
    preset: "career" as PresetKey,
    title: "去新公司，还是留下？",
    description: "手上已有新机会，想看清转职与留任分别需要哪些条件与时间窗口。",
  },
  {
    numeral: "PLATE II",
    tag: "合作博弈",
    preset: "collab" as PresetKey,
    title: "跨部门项目缺资源",
    description: "对比争取人手、缩减范围与调整交付时间的连锁阻力与退路。",
  },
  {
    numeral: "PLATE III",
    tag: "关系抉择",
    preset: "relationship" as PresetKey,
    title: "开口前先想清楚",
    description: "梳理各方顾虑，比较不同沟通时机与表达边界下的可能反应。",
  },
] as const;

const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  dateStyle: "medium",
});

const worldFields = [
  ["resources", "资源"], ["constraints", "时间与其他限制"], ["goals", "目标"],
  ["values", "价值观"], ["lifeThemes", "人生主题"], ["pressures", "压力"], ["externalVariables", "外部变量"],
] as const;
const classify = { fact: "事实", assumption: "假设", unknown: "未知" };

function formatRealityTime(value: string) {
  const parts = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
  return `${part("year")}年${part("month")}月${part("day")}日 ${part("hour")}:${part("minute")}（北京时间，UTC+8）`;
}

export function DashboardWorkspace({ overview }: { overview: SandboxOverview }) {
  const { pinnedRuns, togglePin } = useProductWorkspace();
  const memberNames = new Map(overview.people.items.map((item) => [item.key, item.label]));
  const [question, setQuestion] = useState("");
  const [horizon, setHorizon] = useState<"30_days" | "90_days">("90_days");
  const [launch, setLaunch] = useState<{ preset?: PresetKey; question?: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [intakeBusy, setIntakeBusy] = useState(false);

  const latest = overview.latestCompletedRun;
  const active = overview.running.href;
  const runId = latest
    ? new URL(latest.href, "https://astraloom.local").searchParams.get("run_id")
    : null;
  const runHref = (module: string) =>
    runId ? `/app/${module}?run_id=${encodeURIComponent(runId)}` : `/app/${module}`;

  const dimensions = overview.reality.dimensions;
  const modeledCount = dimensions.filter((d) => d.facts > 0 || d.assumptions > 0).length;
  const factCount = overview.reality.facts.length;
  const assumptionCount = overview.reality.assumptions.length;
  const unknownCount = overview.reality.unknowns.length;

  const meridianSteps = [
    {
      index: "01",
      label: "现实处境",
      done: overview.seed.state === "submitted",
      detail: overview.seed.state === "submitted" ? "已锚定" : "待录入",
    },
    {
      index: "02",
      label: "关键人物",
      done: overview.people.confirmedCount > 0,
      detail:
        overview.people.confirmedCount > 0
          ? `${overview.people.confirmedCount} 位已确认`
          : "待确认",
    },
    {
      index: "03",
      label: "数字分身",
      done: overview.agents.immutableCount > 0,
      detail:
        overview.agents.immutableCount > 0
          ? `${overview.agents.immutableCount} 个已构建`
          : "待生成",
    },
    {
      index: "04",
      label: "关系网络",
      done: overview.graph.exists && overview.graph.locked,
      detail:
        overview.graph.exists && overview.graph.locked
          ? `已封印 · ${overview.graph.edgeCount} 条关系`
          : "待锁定",
    },
  ];

  function open(next: { preset?: PresetKey; question?: string }) {
    setLaunch(next);
    dialog.current?.showModal();
  }

  return (
    <div className="space-y-9">
      <AstralMasterCard className="grid min-h-[440px] content-center">
        <header className="space-y-3">
          <h1 className="text-2xl font-normal leading-snug tracking-[0.03em] [font-family:var(--ast-serif)] sm:text-[32px]">
            把眼前的关键决定，先放进沙盘预演一遍
          </h1>
          <p className="max-w-xl text-sm leading-7 text-[var(--ast-secondary)]">
            写下你正在权衡的选择。沙盘会从你确认的事实与关键人物出发，比较不同做法的可能走向。
          </p>
        </header>
        <form
          className="mt-5 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            open({ question: question.trim() });
          }}
        >
          <AstralOpticalInput
            label="观测主题 / QUERY SUBJECT"
            value={question}
            maxLength={500}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <AstralHorizon value={horizon} onChange={setHorizon} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <AstralDeductionButton type="submit" data-dashboard-primary="true">
              新建推演
            </AstralDeductionButton>
            <Link className="inline-flex min-h-11 items-center" href="/app/new/intake?reality=continue">沿用我的现实资料</Link>
            <Link className="inline-flex min-h-11 items-center" href="/app/new/life-climate">观察长期人生气候</Link>
            <Link
              href="/app/simulation/running?demo=1"
              className="inline-flex min-h-11 items-center px-3 text-sm text-[var(--ast-secondary)] underline-offset-4 hover:text-white hover:underline"
            >
              体验星图示例
            </Link>
          </div>
        </form>
      </AstralMasterCard>

      <section aria-label="沙盘校准链路" className="mx-auto grid w-full max-w-[760px] gap-5 border border-[var(--astral-hair)] bg-[var(--astral-glass-2)] p-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:p-6">
        <div className="flex flex-col items-center justify-center">
          <AstralDimensionDial dimensions={dimensions} modeledCount={modeledCount} />
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <EpistemicSigil state="reality">事实 {factCount}</EpistemicSigil>
            <EpistemicSigil state="hypothesis">假设 {assumptionCount}</EpistemicSigil>
            <EpistemicSigil state="unknown">未知 {unknownCount}</EpistemicSigil>
          </div>
        </div>
        <div className="border-t border-[var(--astral-hair)] pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--astral-ash)]">
              MERIDIAN CALIBRATION · 沙盘校准链路
            </span>
            <Link
              href="/app/reality-profile"
              className="text-xs tracking-[0.06em] text-[var(--astral-gold)] underline-offset-4 transition hover:text-[var(--astral-gold-core)] hover:underline"
            >
              补充现实档案 →
            </Link>
          </div>
          <Link href={overview.nextAction.href} className="mb-3 inline-flex min-h-11 items-center text-sm text-[var(--astral-gold)]">
            {{ sign_in: "登录后继续", start_intake: "填写这次处境", review_people: "核对本次人物",
              build_agents: "生成数字成员", review_graph: "核对人物关系", start_run: "开始推演",
              start_next_run: "开始下一次推演", open_running: "查看进行中的推演", open_latest_result: "打开最近结果" }[overview.nextAction.kind]}
          </Link>
          <ol className="grid grid-cols-2 gap-3">
            {meridianSteps.map((step) => (
              <li
                key={step.index}
                className="flex items-center justify-between gap-3 border px-3.5 py-2.5"
                style={{
                  borderColor: step.done
                    ? "rgba(238, 209, 151, 0.34)"
                    : "rgba(214, 228, 247, 0.12)",
                  background: step.done
                    ? "linear-gradient(90deg, rgba(238, 209, 151, 0.08) 0%, rgba(11, 16, 32, 0.72) 100%)"
                    : "rgba(11, 16, 32, 0.52)",
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[var(--astral-gold-dim)]">
                      {step.index}
                    </span>
                    <span className="text-xs text-[var(--astral-platinum)]">{step.label}</span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-[var(--astral-ash)]">
                    {step.detail}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="text-xs"
                  style={{ color: step.done ? "var(--astral-jade)" : "var(--astral-ash)" }}
                >
                  {step.done ? "✦" : "◌"}
                </span>
              </li>
            ))}
          </ol>
        </div>
        {overview.people.items.length > 0 && (
          <details className="border-t border-[var(--astral-hair)] pt-3 text-sm md:col-span-2">
            <summary className="cursor-pointer py-2">数字生命成员与当前关系</summary>
            <ul className="space-y-1 py-2">
              {overview.people.items.map((person) => (
                <li key={person.key}>{person.label} · {{ user_core: "本人", user_variant: "平行自我", npc: "关键人物" }[person.kind]} · {person.relationship}</li>
              ))}
            </ul>
            {overview.relations.items.length > 0 && <ul className="space-y-1 border-t border-[var(--astral-hair)] py-2">
              {overview.relations.items.map((edge) => (
                <li key={edge.key}>{memberNames.get(edge.fromPersonKey)} → {memberNames.get(edge.toPersonKey)} · {edge.label}</li>
              ))}
            </ul>}
          </details>
        )}
      </section>

      <details data-dashboard-details className="border border-[var(--astral-hair)] p-5 text-sm">
        <summary className="cursor-pointer py-2">查看完整资料与依据</summary>
        <div className="mt-3 space-y-4">
          <h3>现实资料与依据</h3>
          {worldFields.map(([key, label]) => <section key={key}>
            <h4>{label}</h4>
            {overview.world[key].map((item, index) => <div key={index} className="mt-2">
              <p>{item.label}{"kind" in item && item.kind === "structured_resource" && ` · ${item.available} ${item.unit}`}</p>
              {"kind" in item && item.kind === "structured_resource" && <p>范围 {item.minimum}–{item.maximum} {item.unit}{item.usePerTick !== null && ` · 每周期使用：${item.usePerTick}`}</p>}
              {"kind" in item && item.kind === "structured_constraint" && <p>关联资源：{item.resourceLabel} · <time dateTime={item.deadline}>{formatRealityTime(item.deadline)}</time></p>}
              <p>分类：{classify[item.classification]} · {item.evidenceSummary}</p>
            </div>)}
          </section>)}
          <section>
            <h4>当前状态与模拟变化</h4>
            {overview.world.changeNodes.map((node, i) => <p key={i}>{node.label} · {node.evidenceSummary}</p>)}
            {overview.reality.unknowns.length > 0 && <p>尚未建模：{overview.reality.unknowns.map(item => item.label).join("、")}。这些部分尚无已确认资料或模拟事件支持。</p>}
          </section>
          {overview.feedback.exists && <p>已有反馈记录</p>}
          <DashboardCurrentModelSummary />
          <DashboardSymbolicSummary />
        </div>
      </details>

      {/* Secondary Smoked-Glass Section: Active & Recent Runs */}
      {active || latest ? (
        <section aria-labelledby="dashboard-current" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--astral-gold-dim)]">
                EPHEMERIS LOG · 推演记录
              </p>
              <h2
                id="dashboard-current"
                className="mt-1 text-xl font-normal tracking-[0.03em] text-[var(--astral-platinum)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                继续你的决策
              </h2>
            </div>
            <Link
              href="/app/archive"
              className="inline-flex min-h-11 items-center text-xs tracking-[0.08em] text-[var(--astral-gold)] underline-offset-4 transition hover:text-[var(--astral-gold-core)] hover:underline"
            >
              历史记录 · 可查看 {overview.history.count} 条 →
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {active ? (
              <article className="space-y-4 border border-[rgba(146,172,217,0.34)] bg-[var(--astral-glass-2)] p-6">
                <EpistemicSigil state="simulation">推演进行中</EpistemicSigil>
                <p className="text-sm leading-6 text-[var(--astral-silver)]">
                  沙盘正在推演多条路径的演变节点，随时可进入 3D 深空沙盘查看实时进度。
                </p>
                <div>
                  <ButtonLink href={active} variant="eclipse">
                    打开这次推演
                  </ButtonLink>
                </div>
              </article>
            ) : null}

            {latest ? (
              <article className="space-y-4 border border-[var(--astral-hair)] bg-[var(--astral-glass-2)] p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <EpistemicSigil state="reality">已完成</EpistemicSigil>
                    <h3
                      className="mt-2.5 text-lg font-normal text-[var(--astral-platinum)]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      最近完成的推演
                    </h3>
                  </div>
                  <time
                    dateTime={latest.completedAt}
                    className="font-mono text-[11px] tracking-[0.08em] text-[var(--astral-ash)]"
                  >
                    {dateFormat.format(new Date(latest.completedAt))}
                  </time>
                </div>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <ButtonLink href={latest.href} variant="eclipse">
                    打开沙盘
                  </ButtonLink>
                  <ButtonLink href={runHref("compare")} variant="horizon">
                    对照路径
                  </ButtonLink>
                  <ButtonLink href={runHref("actions")} variant="horizon">
                    记录现实进展
                  </ButtonLink>
                  {runId ? (
                    <Button
                      variant="reticle"
                      aria-pressed={pinnedRuns.includes(runId)}
                      onClick={() => togglePin(runId)}
                    >
                      {pinnedRuns.includes(runId) ? "取消置顶" : "置顶至推演列表"}
                    </Button>
                  ) : null}
                </div>
              </article>
            ) : null}
          </div>
        </section>
      ) : null}

      <CelestialDivider />

      <section aria-label="近况与回访" className="space-y-3 border border-[var(--astral-hair)] p-5">
        <h2 className="text-lg">本人记录的现实近况</h2>
        {overview.lifeClimate?.state === "saved_profile" ? <>
          <small>{`资料版本：${overview.lifeClimate.profileRevision}`}</small>
          {overview.lifeClimate.items.map(item => <div key={item.label}>
            <p>{item.classification === "unknown" ? "尚未填写" : item.label}</p>
            <small>{`分类：${{fact:"事实",assumption:"假设",unknown:"未知"}[item.classification]} · ${item.evidenceSummary}`}</small>
          </div>)}
        </> : <p>尚未填写</p>}
        <h3>现实观察期限</h3>
        {overview.nextChange?.state === "recorded_deadlines" ?
          [ ...overview.nextChange.upcoming.map(item=>({item,status:"尚未到期"})),
            ...overview.nextChange.expired.map(item=>({item,status:"已到期，结果待核实"}))
          ].map(({item,status},index)=><p key={index}>{dateFormat.format(new Date(item.deadline))} · {item.label} · {status}</p>)
          : <p>尚无已记录的观察期限，下一次现实变化明确未知。</p>}
        {overview.world.changeNodes.length > 0 && <div><h3>模拟中出现的变化</h3>
          <ul>{overview.world.changeNodes.map(node=><li key={node.label}>{node.label} · {node.evidenceSummary}</li>)}</ul></div>}
      </section>

      {/* Curated scenario templates. */}
      <section aria-labelledby="dashboard-templates" className="space-y-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--astral-gold-dim)]">
            CURATED PLATES · 预设推演母题
          </p>
          <h2
            id="dashboard-templates"
            className="mt-1 text-xl font-normal tracking-[0.03em] text-[var(--astral-platinum)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            从一个场景开始
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {scenarios.map((scenario) => (
            <article
              key={scenario.preset}
              className="flex min-w-0 flex-col justify-between gap-4 border border-[var(--astral-hair)] bg-[var(--astral-glass-2)] p-5 transition hover:border-[var(--astral-gold-line)]"
              style={{ clipPath: "var(--astral-chamfer-sm)" }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[var(--astral-gold-dim)]">
                    {scenario.numeral}
                  </span>
                  <span className="text-[11px] tracking-[0.08em] text-[var(--astral-gold)]">
                    {scenario.tag}
                  </span>
                </div>
                <h3
                  className="mt-3 text-lg font-normal leading-snug text-[var(--astral-platinum)]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {scenario.title}
                </h3>
                <p className="mt-2 text-xs leading-6 text-[var(--astral-silver)]">
                  {scenario.description}
                </p>
              </div>
              <Button
                type="button"
                variant="meridian"
                className="self-start !px-0"
                onClick={() => open({ preset: scenario.preset })}
              >
                使用示例资料 →
              </Button>
            </article>
          ))}
        </div>
      </section>

      {/* Collapsed 14-dimension Reality Ledger */}
      <details
        data-dashboard-details
        className="border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] px-5 py-4"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm text-[var(--astral-platinum)]">
          <span className="flex items-center gap-2.5">
            <span aria-hidden="true" className="text-xs text-[var(--astral-gold)]">
              ◈
            </span>
            <span>展开 14 维现实账本与认知依据（已建模 {modeledCount} / 14）</span>
          </span>
          <span className="font-mono text-[10.5px] tracking-[0.16em] text-[var(--astral-ash)]">
            LEDGER ▾
          </span>
        </summary>
        <div className="mt-4 grid gap-2.5 border-t border-[var(--astral-hair)] pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {dimensions.map((dim) => {
            const state =
              dim.facts > 0 ? "reality" : dim.assumptions > 0 ? "hypothesis" : "unknown";
            const summary =
              dim.facts > 0
                ? `${dim.facts} 项事实`
                : dim.assumptions > 0
                  ? `${dim.assumptions} 项假设`
                  : "明确未知";
            return (
              <div
                key={dim.label}
                className="flex items-center justify-between gap-2 border border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] px-3 py-2 text-xs"
              >
                <span className="text-[var(--astral-silver)]">{dim.label}</span>
                <EpistemicSigil state={state} className="!px-2 !py-0.5 !text-[10px]">
                  {summary}
                </EpistemicSigil>
              </div>
            );
          })}
        </div>
      </details>

      {/* Ceremonial L3 Smoked-Glass Launch Dialog */}
      <dialog
        ref={dialog}
        onCancel={(event) => {
          if (intakeBusy) event.preventDefault();
        }}
        onClose={() => setLaunch(null)}
        aria-label="新建推演"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto border border-[rgba(180,205,250,0.42)] bg-[#060c1e] p-3 text-[var(--astral-platinum)] shadow-[0_28px_90px_rgba(2,4,14,0.85)] backdrop:bg-[rgba(2,4,12,0.8)] sm:p-6"
      >
        <div className="mb-3 flex items-center justify-between border-b border-[var(--astral-hair)] pb-3">
          <span className="text-xs tracking-[0.14em] text-[var(--astral-silver)]">
            发起沙盘推演
          </span>
          <Button
            type="button"
            variant="reticle"
            className="!w-auto shrink-0"
            disabled={intakeBusy}
            onClick={() => dialog.current?.close()}
          >
            关闭
          </Button>
        </div>
        {launch ? (
          <FormalIntakeClient
            embedded
            preset={launch.preset}
            initialQuestion={launch.question}
            initialTimeWindow={horizon}
            onBusyChange={setIntakeBusy}
          />
        ) : null}
      </dialog>
    </div>
  );
}

function AstralDimensionDial({
  dimensions,
  modeledCount,
}: {
  dimensions: SandboxOverview["reality"]["dimensions"];
  modeledCount: number;
}) {
  const total = dimensions.length || 14;
  const cx = 80;
  const cy = 80;
  const r = 60;
  const stepDeg = 360 / total;
  const gapDeg = 5;

  return (
    <figure className="flex flex-col items-center">
      <svg
        width="164"
        height="164"
        viewBox="0 0 160 160"
        role="img"
        aria-label={`数字生命模型维度 · 14 维现实星盘：已建模 ${modeledCount} 项，保留未知 ${total - modeledCount} 项`}
      >
        <circle
          cx={cx}
          cy={cy}
          r={72}
          fill="none"
          stroke="rgba(238, 209, 151, 0.18)"
          strokeWidth="0.75"
          strokeDasharray="2 4"
        />
        <circle
          cx={cx}
          cy={cy}
          r={45}
          fill="none"
          stroke="rgba(214, 228, 247, 0.12)"
          strokeWidth="0.75"
        />

        {dimensions.map((dim, idx) => {
          const startAngle = -90 + idx * stepDeg + gapDeg / 2;
          const endAngle = -90 + (idx + 1) * stepDeg - gapDeg / 2;
          const d = describeArc(cx, cy, r, startAngle, endAngle);
          const stroke =
            dim.facts > 0
              ? "#8DD4B8"
              : dim.assumptions > 0
                ? "#E5B973"
                : "rgba(143, 157, 187, 0.28)";
          const strokeWidth = dim.facts > 0 || dim.assumptions > 0 ? 4 : 2;
          return (
            <path
              key={dim.label}
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="butt"
              strokeDasharray={dim.facts === 0 && dim.assumptions === 0 ? "3 3" : undefined}
            />
          );
        })}

        <text x={cx} y={cy - 16} textAnchor="middle" fill="#EED197" fontSize="9" letterSpacing="2">
          ✦
        </text>
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          fill="#F6F2EA"
          fontSize="21"
          fontFamily="var(--font-geist-mono)"
        >
          {modeledCount}
          <tspan fill="#8F9DBB" fontSize="13">
            /{total}
          </tspan>
        </text>
        <text
          x={cx}
          y={cy + 23}
          textAnchor="middle"
          fill="#8F9DBB"
          fontSize="9"
          letterSpacing="1.6"
        >
          14 维现实星盘
        </text>
      </svg>
    </figure>
  );
}

function polarToCartesian(cx: number, cy: number, radius: number, angleInDegrees: number) {
  const angleInRadians = (angleInDegrees * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}
