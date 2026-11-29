"use client";

import { useEffect, useId, useRef } from "react";
import { Button, EpistemicSigil } from "@/components/ui-foundation";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";
import styles from "./evidence-detail-drawer.module.css";

export function EvidenceDrawerShell({ heading, children, onClose }: {
  heading: string; children: React.ReactNode; onClose(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const scroll = { left: window.scrollX, top: window.scrollY };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const modal = dialog.current;
    modal?.showModal();
    return () => {
      modal?.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      window.scrollTo(scroll);
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.drawer}
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className={styles.header}>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--astral-gold-dim)]">
            EVIDENCE CHAMBER · 溯源检视舱
          </p>
          <h2 id={title} className={`${styles.title} mt-1`}>
            {heading}
          </h2>
        </div>
        <Button variant="horizon" onClick={onClose} className="!min-h-11 !w-auto !px-4 !text-xs">
          关闭并回到原位置
        </Button>
      </header>
      <div className={styles.body}>{children}</div>
    </dialog>
  );
}

export function EvidenceDetailDrawer({ projection, claimKey, onClose }: {
  projection: FormalSandboxResultProjection; claimKey: string; onClose(): void;
}) {
  const claim = projection.claims.find((item) => item.key === claimKey);
  if (!claim) return null;
  const steps = projection.steps.filter((step) => claim.supportingStepKeys.includes(step.key));
  return (
    <EvidenceDrawerShell heading="当前结论的依据" onClose={onClose}>
      <section>
        <div className="flex items-center gap-2">
          <EpistemicSigil state="simulation">条件性结论</EpistemicSigil>
        </div>
        <h3 className={`${styles.sectionTitle} mt-3`}>条件性结论</h3>
        <p className="mt-2.5 text-sm leading-7 text-[var(--astral-platinum)]">{claim.statement}</p>
        <p className="mt-2 text-xs leading-6 text-[var(--astral-silver)]">{claim.uncertainty}</p>
      </section>

      <section>
        <div className="flex items-center gap-2">
          <EpistemicSigil state="simulation">模拟依据 · Simulation</EpistemicSigil>
        </div>
        <h3 className={`${styles.sectionTitle} mt-3 text-[var(--astral-blue)]`}>
          模拟依据 · Simulation
        </h3>
        <p className="mt-1.5 text-xs leading-6 text-[var(--astral-ash)]">
          仅展示这条结论直接引用的模拟步骤。
        </p>
        {steps.map((step) => (
          <article key={step.key} className={styles.item}>
            <h4 className="font-mono text-xs tracking-[0.14em] text-[var(--astral-gold)]">
              步骤 {step.order}
            </h4>
            <p className="mt-1.5 text-sm leading-6 text-[var(--astral-platinum)]">{step.label}</p>
          </article>
        ))}
        {claim.supportingStepKeys.some((key) => !steps.some((step) => step.key === key)) ? (
          <p className="mt-3 text-xs text-[var(--astral-ash)]">
            部分引用步骤未记录为可展示内容，保留未知。
          </p>
        ) : null}
      </section>

      <section>
        <h3 className={styles.sectionTitle}>现实来源与输入假设</h3>
        <p className="mt-1.5 text-xs leading-6 text-[var(--astral-ash)]">
          这些是本次运行的冻结输入；当前记录没有提供这条结论与每项输入的一一对应关系。
        </p>
        <details className="mt-3 border border-[var(--astral-hair)] bg-[rgba(5,7,17,0.45)] px-4 py-2">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm text-[var(--astral-platinum)]">
            查看本次冻结输入
          </summary>
          <div className="border-t border-[var(--astral-hair)] pb-3 pt-3">
            <EpistemicSigil state="reality">已提供事实 · Reality</EpistemicSigil>
            <h4 className="sr-only">已提供事实 · Reality</h4>
            {projection.facts.length ? (
              projection.facts.map((item) => (
                <p className="mt-2 text-sm text-[var(--astral-silver)]" key={item.key}>
                  {item.statement}
                </p>
              ))
            ) : (
              <p className="mt-2 text-xs text-[var(--astral-ash)]">未记录可展示的现实事实。</p>
            )}

            <div className="mt-4">
              <EpistemicSigil state="hypothesis">输入假设 · Hypothesis</EpistemicSigil>
              <h4 className="sr-only">输入假设 · Hypothesis</h4>
              {projection.assumptions.length ? (
                projection.assumptions.map((item) => (
                  <p className="mt-2 text-sm text-[var(--astral-silver)]" key={item.key}>
                    {item.statement}
                  </p>
                ))
              ) : (
                <p className="mt-2 text-xs text-[var(--astral-ash)]">未记录可展示的输入假设。</p>
              )}
            </div>
          </div>
        </details>
      </section>

      <p className={styles.boundary}>
        ✦ 模拟事件不是现实发生的证明。未知不会用当前资料补写；关闭后返回刚才的位置。
      </p>
    </EvidenceDrawerShell>
  );
}
