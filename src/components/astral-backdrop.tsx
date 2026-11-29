"use client";

import { useEffect, useRef } from "react";

export function AstralBackdrop({
  intensity = "observatory",
}: {
  intensity?: "observatory" | "sanctuary";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let rafId = 0;
    let stars: Array<{ x: number; y: number; r: number; phase: number; speed: number; gold: boolean }> = [];
    let nodes: Array<{ x: number; y: number; vx: number; vy: number; r: number }> = [];
    const mouse = { x: -999, y: -999 };

    function resize() {
      if (!canvas) return;
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      stars = Array.from({ length: 76 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.15 + 0.35,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.014 + 0.004,
        gold: Math.random() < 0.48,
      }));
      nodes = Array.from({ length: 20 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        r: Math.random() * 1.3 + 0.85,
      }));
    }

    function onMove(e: PointerEvent) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });

    function tick() {
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        s.phase += s.speed;
        const a = 0.16 + 0.44 * (0.5 + 0.5 * Math.sin(s.phase));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.gold ? `rgba(238,209,151,${a})` : `rgba(214,228,247,${a})`;
        ctx.fill();
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > w) n.vx *= -1;
        if (n.y < 0 || n.y > h) n.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const d = Math.hypot(n.x - m.x, n.y - m.y);
          if (d < 142) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(146,172,217,${(1 - d / 142) * 0.13})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }

        const md = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        if (md < 176) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(238,209,151,${(1 - md / 176) * 0.34})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(238,209,151,0.62)";
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className={`astral-backdrop astral-backdrop-${intensity}`} aria-hidden="true">
      <div className="astral-stage-art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero/Astraloom_Hero_WEB_1440P_poster.webp" alt="" />
      </div>
      <div className="astral-stage-nebula" />
      <canvas ref={canvasRef} className="astral-cosmos-canvas" />
      <div className="astral-meridian-axis" />
    </div>
  );
}
