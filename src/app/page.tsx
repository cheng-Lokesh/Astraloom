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
    "AI 自动建模推演",
    "无需手动配置复杂参数，后台自动梳理人物关系、构建模拟分身，并在受控沙盘中展开多路径推演。",
  ],
  [
    "03 · EPHEMERIS INSIGHT",
    "看清转折与下一步",
    "直接拿到带证据溯源的条件结论、关键时间线和值得留意的现实信号，帮你在行动前心中有数。",
  ],
] as const;

const scenarios = [
  {
    numeral: "PLATE I",
    tag: "职场选择",
    title: "跳槽 Offer vs 留任等晋升",
    desc: "比较不同谈判节奏下，上级、HR 与团队在未来 30–90 天的可能反应与结构分岔。",
    href: "/app/new/intake?preset=career",
  },
  {
    numeral: "PLATE II",
    tag: "合作博弈",
    title: "关键项目推进与资源争取",
    desc: "预演不同沟通策略带来的推进阻力、关键节点与备选退路。",
    href: "/app/new/intake?preset=collab",
  },
  {
    numeral: "PLATE III",
    tag: "关系抉择",
    title: "重要沟通前的时机与边界",
    desc: "在真正开口前，先在沙盘里看清不同表达方式可能引发的连锁变化。",
    href: "/app/new/intake?preset=relationship",
  },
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
              <a href="#scenarios">适用场景</a>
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
              面对跳槽、谈判、合作或重要关系抉择，只需用自然语言描述现状。Astraloom 严格区隔现实事实与条件模拟，为你展开未来 30–90 天的可能走向与关键转折。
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

        <div id="scenarios" className="formal-scenario-section">
          <div className="formal-continuation-heading">
            <span>CURATED PLATES · 高频使用场景</span>
            <h2>不知道怎么写？选一个母题直接开始</h2>
          </div>
          <div className="formal-scenario-grid">
            {scenarios.map((item) => (
              <Link key={item.title} href={item.href} className="formal-scenario-card">
                <div>
                  <div className="formal-scenario-meta">
                    <span className="formal-scenario-numeral">{item.numeral}</span>
                    <span className="formal-scenario-tag">{item.tag}</span>
                  </div>
                  <h3 className="formal-scenario-title">{item.title}</h3>
                  <p className="formal-scenario-desc">{item.desc}</p>
                </div>
                <span className="formal-scenario-cta">
                  <span>用这个场景开始推演</span>
                  <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
