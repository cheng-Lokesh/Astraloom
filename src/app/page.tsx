import Link from "next/link";
import { FormalHeroMotion } from "@/components/hero/formal-hero-motion";
import { ButtonLink, CelestialDivider, EpistemicSigil } from "@/components/ui-foundation";

const steps = [
  [
    "01 · ANCHOR REALITY",
    "写下你的处境",
    "用自己的话说明眼前的问题、涉及的人和你的顾虑，不确定的信息可以直接保留未知，绝不强行编造。",
  ],
  [
    "02 · CAUSAL LOOM",
    "确认这次怎样推演",
    "系统整理你提供的材料，由你确认参与者、想尝试的做法和条件，再推演可能的变化。",
  ],
  [
    "03 · EPHEMERIS INSIGHT",
    "看清转折与下一步",
    "直接拿到带证据溯源的条件结论、关键时间线和值得留意的现实信号，帮你在行动前心中有数。",
  ],
] as const;

export default function HomePage() {
  return (
    <main className="formal-home">
      <section className="formal-hero" aria-label="Astraloom 产品介绍">
        <div className="formal-hero-stage">
          <FormalHeroMotion />
          <video
            className="formal-hero-video"
            src="/hero/Astraloom_Hero_WEB_1440P.mp4"
            poster="/hero/Astraloom_Hero_WEB_1440P_poster.webp"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            tabIndex={-1}
          />
          <div className="formal-hero-veil" aria-hidden="true" />

          <header className="formal-hero-header">
            <Link className="formal-logo" href="/" aria-label="Astraloom 首页">
              <span className="formal-logo-orbit" aria-hidden="true">
                <i />
              </span>
              <span>Astraloom</span>
            </Link>
            <nav className="formal-navigation" aria-label="主导航">
              <a href="#how-it-works">怎么用</a>
              <Link href="/app/simulation/running?demo=1">星图示例</Link>
              <Link href="/app/dashboard">我的沙盘</Link>
            </nav>
            <div className="formal-header-actions">
              <Link className="formal-join" href="/login">
                登录
              </Link>
            </div>
          </header>

          <div className="formal-hero-center">
            <p className="formal-hero-eyebrow">
              <span aria-hidden="true">✦</span>
              <span>OBSERVATORY · AI 人生决策推演沙盘</span>
              <span aria-hidden="true">✦</span>
            </p>
            <h1 className="formal-hero-title">
              把眼前的关键决定，先放进沙盘预演一遍
            </h1>
            <p className="formal-hero-subtitle">
              写下已经发生的事和你想尝试的做法。你可以独自推演，也可以带入相关的人，看看接下来 30 或 90 天，哪些条件会改变局面。
            </p>
            <div className="formal-hero-actions">
              <ButtonLink
                href="/app/new/intake"
                variant="eclipse"
                className="!min-h-12 !px-7 !text-sm"
              >
                <span aria-hidden="true" className="text-[var(--astral-gold)]">
                  ✦
                </span>
                <span>立即开始推演 →</span>
              </ButtonLink>
              <ButtonLink
                href="/app/simulation/running?demo=1"
                variant="horizon"
                className="!min-h-12 !px-6 !text-sm"
              >
                先看星图示例
              </ButtonLink>
            </div>

            <div className="formal-epistemic-strip" aria-label="四态认知诚实边界">
              <EpistemicSigil state="reality">现实事实</EpistemicSigil>
              <EpistemicSigil state="hypothesis">显式假设</EpistemicSigil>
              <EpistemicSigil state="simulation">条件模拟</EpistemicSigil>
              <EpistemicSigil state="unknown">保留未知</EpistemicSigil>
            </div>
          </div>

          <a className="formal-scroll-prompt" href="#how-it-works" aria-label="向下了解更多">
            <span>向下了解</span>
            <i aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className="formal-continuation" id="how-it-works" aria-label="三步完成一次推演">
        <div className="formal-continuation-heading">
          <span>THREE-STEP OBSERVATORY PROTOCOL · 3 步完成一次推演</span>
          <h2>不用懂任何专业术语，30 秒就能起盘。</h2>
        </div>

        <div className="formal-continuation-grid">
          {steps.map(([index, title, body]) => (
            <article key={title}>
              <small>{index}</small>
              <strong>{title}</strong>
              <p>{body}</p>
            </article>
          ))}
        </div>

        <CelestialDivider className="mt-16" />

      </section>
    </main>
  );
}
