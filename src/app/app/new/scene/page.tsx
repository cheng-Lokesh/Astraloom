"use client";

import { AppShell } from "@/components/app-shell";
import { ButtonLink } from "@/components/ui-foundation";
import { useLanguage } from "@/components/language-provider";

export default function ScenePage() {
  const { locale } = useLanguage();
  return (
    <AppShell>
      <main id="main-content" className="mx-auto max-w-3xl space-y-6 py-8">
        <h1 className="text-2xl">你想推演什么？</h1>
        <p>
          从自己的问题开始。写下已经发生的事、想尝试的做法，以及影响结果的人或条件。
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/app/new/intake" variant="eclipse">
            描述我的处境
          </ButtonLink>
          <ButtonLink href="/app/new/intake?reality=continue" variant="horizon">
            {locale === "en"
              ? "Use my saved reality profile"
              : "沿用我的现实资料"}
          </ButtonLink>
          <ButtonLink href="/app/new/life-climate" variant="horizon">
            观察长期人生气候
          </ButtonLink>
        </div>
      </main>
    </AppShell>
  );
}
