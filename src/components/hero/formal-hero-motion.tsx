"use client";

import { useEffect } from "react";

export function FormalHeroMotion() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".formal-hero");
    const stage = hero?.querySelector<HTMLElement>(".formal-hero-stage");
    if (!hero || !stage) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scrollFrame = 0;

    const updateExit = () => {
      scrollFrame = 0;
      const travel = Math.max(hero.offsetHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / travel));
      stage.style.setProperty("--exit-progress", reducedMotion.matches ? "0" : progress.toFixed(3));
    };
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateExit);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (reducedMotion.matches || event.pointerType === "touch") return;
      const x = (event.clientX / window.innerWidth - .5) * 2;
      const y = (event.clientY / window.innerHeight - .5) * 2;
      stage.style.setProperty("--ui-shift-x", `${(x * 2.5).toFixed(2)}px`);
      stage.style.setProperty("--ui-shift-y", `${(y * 2).toFixed(2)}px`);
    };
    const onPointerLeave = () => {
      stage.style.setProperty("--ui-shift-x", "0px");
      stage.style.setProperty("--ui-shift-y", "0px");
    };

    hero.addEventListener("pointermove", onPointerMove, { passive: true });
    hero.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    reducedMotion.addEventListener("change", onScroll);
    updateExit();
    return () => {
      window.cancelAnimationFrame(scrollFrame);
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      reducedMotion.removeEventListener("change", onScroll);
    };
  }, []);

  return null;
}
