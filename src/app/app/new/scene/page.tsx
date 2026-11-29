"use client";

import Link from "next/link";

import { useLanguage } from "@/components/language-provider";
import { AppShell } from "@/components/app-shell";
import { ButtonLink, SurfaceCard } from "@/components/ui-foundation";

const cards = [
  {
    tag: "职场选择",
    title: "跳槽、晋升或转岗决策",
    desc: "预演未来 30–90 天内，不同选择下主管、团队与外部机会的演变。",
    href: "/app/new/intake?preset=career",
    cta: "从职场场景开始",
  },
  {
    tag: "合作谈判",
    title: "资源争取与跨方推进",
    desc: "看清不同沟通策略可能触发的配合、阻力与关键转折点。",
    href: "/app/new/intake?preset=collab",
    cta: "从合作场景开始",
  },
  {
    tag: "关系抉择",
    title: "重要沟通前的时机判断",
    desc: "在真正开口前，先演练不同表达方式与边界带来的后续变化。",
    href: "/app/new/intake?preset=relationship",
    cta: "从关系场景开始",
  },
] as const;

export default function ScenePage() {
  const { locale } = useLanguage();
  return (
    <AppShell>
      <main id="main-content" className="mx-auto w-full max-w-5xl space-y-6 py-6 sm:py-10">
        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--evidence-gold)]">
            开始推演
          </p>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
            你想推演哪类问题？
          </h1>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">
            选一个最接近的场景直接套用模板，或者从空白自由描述你的处境。
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <SurfaceCard
              key={card.title}
              className="flex flex-col justify-between gap-4 !rounded-lg border border-white/10 !bg-[var(--mf-surface-soft)] !p-5 !shadow-none"
            >
              <div>
                <span className="text-xs font-medium text-[var(--evidence-gold)]">
                  {card.tag}
                </span>
                <h2 className="mt-1.5 text-lg font-semibold text-[var(--text-primary)]">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                  {card.desc}
                </p>
              </div>
              <ButtonLink href={card.href} variant="secondary" className="!min-h-10 sm:!w-auto">
                {card.cta} →
              </ButtonLink>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <ButtonLink
            href="/app/new/intake"
            variant="eclipse"
          >
            直接自由输入问题 →
          </ButtonLink>
          <ButtonLink href="/app/new/life-climate" variant="horizon">观察长期人生气候</ButtonLink>
          <ButtonLink href="/app/new/intake?reality=continue" variant="horizon">{locale === "en" ? "Use my saved reality profile" : "沿用我的现实资料"}</ButtonLink>
          <Link
            href="/app/archive"
            className="text-sm text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--text-primary)] hover:underline"
          >
            查看过往推演记录
          </Link>
        </div>
      </main>
    </AppShell>
  );
}
