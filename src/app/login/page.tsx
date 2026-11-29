"use client";

import { AppShell } from "@/components/app-shell";
import { useLanguage } from "@/components/language-provider";
import { ButtonLink, SurfaceCard } from "@/components/ui-foundation";
import { LoginForm } from "./login-form";

const loginCopy = {
  en: {
    eyebrow: "Astraloom",
    title: "Sign in to your sandbox",
    body: "Save your simulations and revisit insights anytime.",
    formTitle: "Sign in or create an account",
    startTitle: "How it works",
    steps: [
      ["Describe your choice", "Write down what happened and what you want to figure out."],
      ["Auto-run simulation", "Astraloom models the key people, dynamics, and possible turns automatically."],
      ["See clear takeaways", "Review conclusions, timelines, and signals to watch before acting."],
    ],
    example: "Try an interactive example first",
    exampleNote: "No account required.",
  },
  zh: {
    eyebrow: "Astraloom",
    title: "登录你的个人沙盘",
    body: "登录后即可保存每次推演记录，随时回顾与对比。",
    formTitle: "登录或注册账号",
    startTitle: "3 步预演你的关键决定",
    steps: [
      ["写下眼前的处境", "用自然语言描述发生了什么和你想搞明白的问题。"],
      ["一键自动推演", "系统自动梳理关键人物与关系脉络，模拟未来 30–90 天走向。"],
      ["看清转折与行动", "直接获取核心结论、关键时间线和值得留意的现实信号。"],
    ],
    example: "先体验星图示例",
    exampleNote: "无需登录，立即预览推演效果。",
  },
};

export default function LoginPage() {
  const { locale } = useLanguage();
  const copy = loginCopy[locale];

  return (
    <AppShell navigation="isolated">
      <main className="mx-auto w-full max-w-4xl space-y-6 py-8 sm:py-14" aria-labelledby="login-title">
        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--evidence-gold)]">
            {copy.eyebrow}
          </p>
          <h1 id="login-title" className="astral-ink-moonlight text-3xl font-normal leading-tight [font-family:var(--font-display)]">
            {copy.title}
          </h1>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">{copy.body}</p>
        </header>

        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
          <SurfaceCard className="min-w-0 space-y-5 p-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{copy.formTitle}</h2>
            <LoginForm />
            <div className="border-t border-white/10 pt-4">
              <ButtonLink href="/app/simulation/running?demo=1" variant="secondary" className="!w-auto min-h-11 px-4 py-2.5">
                {copy.example} →
              </ButtonLink>
              <p className="mt-2 text-xs text-[var(--text-muted)]">{copy.exampleNote}</p>
            </div>
          </SurfaceCard>

          <SurfaceCard className="min-w-0 space-y-5 p-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{copy.startTitle}</h2>
            <ol className="space-y-5">
              {copy.steps.map(([title, description], index) => (
                <li key={title} className="space-y-1">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    <span className="mr-2.5 font-mono text-[var(--signal-cyan)]">0{index + 1}</span>
                    {title}
                  </h3>
                  <p className="text-sm leading-6 text-[var(--text-secondary)]">{description}</p>
                </li>
              ))}
            </ol>
          </SurfaceCard>
        </div>
      </main>
    </AppShell>
  );
}
