"use client";

import { languageOptions } from "@/lib/i18n";

import { useLanguage } from "./language-provider";

export function LanguageSwitcher() {
  const { displayLocale, setLocale } = useLanguage();
  const current =
    languageOptions.find((option) => option.locale === displayLocale) ??
    languageOptions[0];

  return (
    <details className="group relative">
      <summary
        aria-label="Language selector"
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md border border-[var(--astral-hair)] bg-[rgba(255,255,255,0.055)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-[0_10px_32px_rgba(0,0,0,0.16)] transition hover:border-[var(--astral-gold-line)] hover:bg-[var(--astral-gold-soft)] [&::-webkit-details-marker]:hidden"
      >
        <span className="grid h-5 w-5 place-items-center rounded border border-[var(--astral-hair)] text-[10px] text-[var(--signal-cyan)]">
          Ln
        </span>
        <span className="hidden sm:inline">{current.nativeLabel}</span>
        <span className="text-[var(--text-muted)]">v</span>
      </summary>
      <div className="absolute right-0 z-50 mt-2 grid w-44 gap-1 rounded-md border border-[var(--astral-hair-mid)] bg-[var(--astral-void)] p-1.5 shadow-[0_18px_54px_rgba(0,0,0,0.38)]">
        {languageOptions.map((option) => {
          const active = option.locale === displayLocale;

          return (
            <button
              key={option.locale}
              type="button"
              onClick={() => setLocale(option.locale)}
              className={`flex min-h-11 items-center justify-between rounded px-2.5 py-2 text-left text-xs font-semibold transition ${
                active
                  ? "bg-[var(--astral-gold-soft)] text-[var(--signal-cyan)]"
                  : "text-[var(--text-secondary)] hover:bg-[rgba(255,255,255,0.06)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span>{option.nativeLabel}</span>
              {active ? <span aria-hidden="true">ok</span> : null}
            </button>
          );
        })}
      </div>
    </details>
  );
}
