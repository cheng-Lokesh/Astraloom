"use client";

const sections = [
  ["run-result-overview", "结果概览"],
  ["run-result-timeline", "路径与时间线"],
  ["run-result-evidence", "结论与依据"],
  ["run-result-inputs", "冻结资料"],
  ["run-outcome-observations", "现实回访"],
] as const;

export function ResultSectionNavigation() {
  return (
    <nav
      aria-label="结果内容"
      className="my-6 flex flex-wrap gap-2 border-y border-[var(--astral-hair)] py-3"
    >
      {sections.map(([id, label], index) => (
        <a
          key={id}
          href={`#${id}`}
          className="inline-flex min-h-11 items-center gap-2 border border-[var(--astral-hair)] bg-[var(--astral-glass-1)] px-3.5 py-2 text-xs tracking-[0.06em] text-[var(--astral-silver)] transition hover:border-[var(--astral-gold-line)] hover:text-[var(--astral-gold-core)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--astral-gold)]"
          onClick={(event) => {
            const target = document.getElementById(id);
            if (target) {
              event.preventDefault();
              const details = target.closest("details");
              if (details) details.open = true;
              target.focus({ preventScroll: true });
              target.scrollIntoView({ block: "start", behavior: "instant" });
            }
          }}
        >
          <span aria-hidden="true" className="font-mono text-[10px] text-[var(--astral-gold-dim)]">
            0{index + 1}
          </span>
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
