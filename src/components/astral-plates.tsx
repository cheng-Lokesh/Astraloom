"use client";

import { useEffect, useRef, useState } from "react";

function drawStar4(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rOut: number,
  rIn: number,
  rot: number,
  fill: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/**
 * Compact interactive Watchmaker Astrolabe Emblem for the Command Sanctuary hero
 */
export function HeroAstrolabeEmblem({ size = 128 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    let t = 0;
    let flareAngle = -Math.PI / 2;
    let targetAngle = -Math.PI / 2;
    let rafId = 0;

    function onMove(e: PointerEvent) {
      if (!c) return;
      const r = c.getBoundingClientRect();
      targetAngle = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
    }

    window.addEventListener("pointermove", onMove, { passive: true });

    function render() {
      if (!ctx) return;
      t += reduced ? 0 : 0.006;
      flareAngle += (targetAngle - flareAngle) * 0.06;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, 130);
      aura.addColorStop(0, "rgba(255,248,230,0.28)");
      aura.addColorStop(0.4, "rgba(238,209,151,0.12)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.14);
      ctx.strokeStyle = "rgba(238,209,151,0.58)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 118, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const maj = i % 5 === 0;
        ctx.strokeStyle = maj ? "rgba(255,248,230,0.82)" : "rgba(238,209,151,0.28)";
        ctx.lineWidth = maj ? 1.4 : 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (maj ? 106 : 111), Math.sin(a) * (maj ? 106 : 111));
        ctx.lineTo(Math.cos(a) * 118, Math.sin(a) * 118);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-t * 0.22);
      ctx.strokeStyle = "rgba(214,228,247,0.34)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 36, 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(238,209,151,0.40)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 36, -0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.globalCompositeOperation = "source-over";
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fillStyle = "#04060e";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,248,230,0.82)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.globalCompositeOperation = "lighter";
      drawStar4(ctx, cx + Math.cos(flareAngle) * 34, cy + Math.sin(flareAngle) * 34, 16, 2.2, flareAngle, "#FFF8E6");
      drawStar4(ctx, cx, cy, 20, 2.8, 0, "#FFF8E6");

      if (!reduced) rafId = window.requestAnimationFrame(render);
    }

    render();
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={280}
      height={280}
      style={{ width: size, height: size }}
      className="block"
      aria-hidden="true"
    />
  );
}

/**
 * PLATE I — Interactive Eclipse Horizon & Temple Mirror
 */
export function EclipseHorizonPlate({
  badge = "PLATE I · ECLIPSE HORIZON",
  coord = "INTERACTIVE CORONA",
}: {
  badge?: string;
  coord?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const horizon = H * 0.63;
    const ey = horizon - 82;
    let t = 0;
    let rimAngle = -Math.PI / 2;
    let targetAngle = -Math.PI / 2;
    let rafId = 0;

    const skyStars = Array.from({ length: 64 }, () => ({
      x: Math.random() * W,
      y: Math.random() * horizon,
      r: Math.random() * 1.1 + 0.3,
      p: Math.random() * 6.28,
    }));

    function onMove(e: PointerEvent) {
      if (!c) return;
      const r = c.getBoundingClientRect();
      const mx = ((e.clientX - r.left) / r.width) * W;
      const my = ((e.clientY - r.top) / r.height) * H;
      targetAngle = Math.atan2(my - ey, mx - cx);
    }

    c.addEventListener("pointermove", onMove);

    function draw() {
      if (!ctx) return;
      t += reduced ? 0 : 0.01;
      rimAngle += (targetAngle - rimAngle) * 0.08;

      ctx.globalCompositeOperation = "source-over";
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#03050F");
      sky.addColorStop(0.62, "#0C1530");
      sky.addColorStop(0.64, "#050814");
      sky.addColorStop(1, "#020308");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = "lighter";
      for (const s of skyStars) {
        const a = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2 + s.p));
        ctx.fillStyle = `rgba(238,209,151,${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const rPulse = 122 + Math.sin(t * 1.4) * 6;
      const corona = ctx.createRadialGradient(cx, ey, 54, cx, ey, rPulse * 1.75);
      corona.addColorStop(0, "rgba(255,248,230,0.92)");
      corona.addColorStop(0.24, "rgba(238,209,151,0.38)");
      corona.addColorStop(0.58, "rgba(130,160,218,0.12)");
      corona.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = corona;
      ctx.fillRect(0, 0, W, horizon);

      ctx.save();
      ctx.translate(cx, ey);
      ctx.rotate(t * 0.12);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const len = 80 + Math.sin(t * 2.2 + i * 1.3) * 16 + (i % 3 === 0 ? 20 : 0);
        ctx.strokeStyle = i % 3 === 0 ? "rgba(255,248,230,0.34)" : "rgba(238,209,151,0.16)";
        ctx.lineWidth = i % 3 === 0 ? 1.1 : 0.7;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(cx, ey);
      ctx.rotate(-t * 0.16);
      ctx.strokeStyle = "rgba(238,209,151,0.44)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 114, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(214,228,247,0.22)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, 138, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.globalCompositeOperation = "source-over";
      ctx.beginPath();
      ctx.arc(cx, ey, 58, 0, Math.PI * 2);
      ctx.fillStyle = "#02040A";
      ctx.fill();
      ctx.strokeStyle = "#FFF8E6";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.globalCompositeOperation = "lighter";
      drawStar4(ctx, cx + Math.cos(rimAngle) * 58, ey + Math.sin(rimAngle) * 58, 22, 2.6, rimAngle, "#FFF8E6");
      drawStar4(ctx, cx - Math.cos(rimAngle) * 58, ey - Math.sin(rimAngle) * 58, 12, 1.6, rimAngle, "#EED197");

      const axis = ctx.createLinearGradient(cx, 0, cx, H);
      axis.addColorStop(0, "rgba(255,248,230,0)");
      axis.addColorStop(0.42, "rgba(255,248,230,0.78)");
      axis.addColorStop(1, "rgba(238,209,151,0.24)");
      ctx.strokeStyle = axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, H);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizon, W, H - horizon);
      ctx.clip();
      for (let i = -8; i <= 8; i++) {
        ctx.strokeStyle = i === 0 ? "rgba(255,248,230,0.45)" : "rgba(238,209,151,0.14)";
        ctx.lineWidth = i === 0 ? 1.2 : 0.7;
        ctx.beginPath();
        ctx.moveTo(cx + i * 18, horizon);
        ctx.lineTo(cx + i * 116, H);
        ctx.stroke();
      }
      for (let i = 1; i <= 15; i++) {
        const y = horizon + i * i * 0.68;
        const span = Math.max(16, 164 - i * 8 + Math.sin(t * 2.2 + i * 0.9) * 16);
        ctx.strokeStyle = `rgba(255,248,230,${0.36 - i * 0.02})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - span, y);
        ctx.lineTo(cx + span, y);
        ctx.stroke();
      }
      ctx.restore();

      const hz = ctx.createLinearGradient(0, horizon, W, horizon);
      hz.addColorStop(0, "rgba(238,209,151,0)");
      hz.addColorStop(0.5, "rgba(255,248,230,0.85)");
      hz.addColorStop(1, "rgba(238,209,151,0)");
      ctx.strokeStyle = hz;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      ctx.lineTo(W, horizon);
      ctx.stroke();

      if (!reduced) rafId = window.requestAnimationFrame(draw);
    }

    draw();
    return () => {
      window.cancelAnimationFrame(rafId);
      c.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className="astral-viewport-shell">
      <i className="astral-vp-corner tl" aria-hidden="true" />
      <i className="astral-vp-corner tr" aria-hidden="true" />
      <i className="astral-vp-corner bl" aria-hidden="true" />
      <i className="astral-vp-corner br" aria-hidden="true" />
      <div className="astral-plate-box">
        <div className="astral-plate-hud">
          <span className="astral-plate-badge">{badge}</span>
          <span className="astral-plate-coord">{coord}</span>
        </div>
        <canvas ref={canvasRef} width={720} height={450} aria-hidden="true" />
      </div>
      <div className="astral-plate-vernier" aria-hidden="true" />
    </div>
  );
}

/**
 * PLATE II — Interactive Gravitational Causal Loom
 */
export function GravitationalLoomPlate({
  badge = "PLATE II · GRAVITATIONAL LOOM",
  coord = "GRAVITY WELL",
}: {
  badge?: string;
  coord?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    let t = 0;
    let mx = cx;
    let my = cy;
    let hover = false;
    let rafId = 0;

    const photons = Array.from({ length: 16 }, (_, i) => ({
      line: i % 14,
      prog: Math.random(),
      speed: 0.0028 + Math.random() * 0.0032,
    }));

    function onMove(e: PointerEvent) {
      if (!c) return;
      const r = c.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * W;
      my = ((e.clientY - r.top) / r.height) * H;
      hover = true;
    }

    function onLeave() {
      hover = false;
    }

    c.addEventListener("pointermove", onMove);
    c.addEventListener("pointerleave", onLeave);

    function filamentY(nx: number, i: number, time: number) {
      const ratio = i / 25;
      const pinch = Math.pow(Math.sin(nx * Math.PI), 1.4);
      const lens = Math.exp(-Math.pow((nx - 0.5) * 4.5, 2));
      const wave =
        Math.sin(nx * 5.2 + time + i * 0.19) * (50 * pinch) +
        Math.cos(nx * 2.8 - time * 0.7 + i * 0.12) * 16 * pinch;
      let y = cy + wave + (ratio - 0.5) * 155 * (1 - lens * 0.82);
      if (hover) {
        const dx = nx * W - mx;
        const pull = Math.exp(-(dx * dx) / 22000);
        y += (my - y) * pull * 0.34;
      }
      return y;
    }

    function draw() {
      if (!ctx) return;
      t += reduced ? 0 : 0.011;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#03050F";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      [0.18, 0.34, 0.5, 0.66, 0.82].forEach((px, idx) => {
        const x = W * px;
        ctx.strokeStyle = idx === 2 ? "rgba(238,209,151,0.28)" : "rgba(214,228,247,0.10)";
        ctx.lineWidth = idx === 2 ? 1 : 0.7;
        ctx.setLineDash(idx === 2 ? [] : [3, 5]);
        ctx.beginPath();
        ctx.moveTo(x, 22);
        ctx.lineTo(x, H - 22);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 220);
      g.addColorStop(0, "rgba(255,248,230,0.24)");
      g.addColorStop(0.45, "rgba(238,209,151,0.11)");
      g.addColorStop(0.75, "rgba(110,142,204,0.08)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 12) {
          const y = filamentY(x / W, i, t);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, "rgba(214,228,247,0.04)");
        grad.addColorStop(0.35, i % 4 === 0 ? "rgba(238,209,151,0.34)" : "rgba(214,228,247,0.16)");
        grad.addColorStop(0.5, i % 3 === 0 ? "rgba(255,248,230,0.62)" : "rgba(238,209,151,0.36)");
        grad.addColorStop(0.65, "rgba(146,172,217,0.24)");
        grad.addColorStop(1, "rgba(214,228,247,0.05)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = i % 5 === 0 ? 1.4 : 0.75;
        ctx.stroke();
      }

      for (const p of photons) {
        p.prog = (p.prog + p.speed) % 1;
        const x = p.prog * W;
        const y = filamentY(p.prog, p.line * 2, t);
        const pg = ctx.createRadialGradient(x, y, 0.5, x, y, 10);
        pg.addColorStop(0, "#FFF8E6");
        pg.addColorStop(0.4, "rgba(238,209,151,0.58)");
        pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.save();
      ctx.rotate(t * 0.28);
      ctx.strokeStyle = "rgba(238,209,151,0.58)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([16, 6, 2, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.save();
      ctx.rotate(-t * 0.42);
      ctx.strokeStyle = "rgba(214,228,247,0.48)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawStar4(ctx, 0, 0, 22, 2.8, 0, "#FFF8E6");
      ctx.restore();

      if (!reduced) rafId = window.requestAnimationFrame(draw);
    }

    draw();
    return () => {
      window.cancelAnimationFrame(rafId);
      c.removeEventListener("pointermove", onMove);
      c.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="astral-viewport-shell">
      <i className="astral-vp-corner tl" aria-hidden="true" />
      <i className="astral-vp-corner tr" aria-hidden="true" />
      <i className="astral-vp-corner bl" aria-hidden="true" />
      <i className="astral-vp-corner br" aria-hidden="true" />
      <div className="astral-plate-box">
        <div className="astral-plate-hud">
          <span className="astral-plate-badge">{badge}</span>
          <span className="astral-plate-coord">{coord}</span>
        </div>
        <canvas ref={canvasRef} width={720} height={450} aria-hidden="true" />
      </div>
      <div className="astral-plate-vernier" aria-hidden="true" />
    </div>
  );
}

/**
 * PLATE III — Interactive Swiss Horology Astrolabe Atlas
 */
export function AstrolabeAtlasPlate({
  badge = "PLATE III · ASTROLABE ATLAS",
}: {
  badge?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [coord, setCoord] = useState("RA 05h35m · LOCKED");

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    let t = 0;
    let mx = -1;
    let my = -1;
    let rafId = 0;

    const nodes = [
      { a: 0.38, r: 112, id: "α-01", col: "#8DD4B8" },
      { a: 1.32, r: 154, id: "β-02", col: "#EED197" },
      { a: 2.18, r: 102, id: "γ-03", col: "#D6E4F7" },
      { a: 3.12, r: 162, id: "δ-04", col: "#EED197" },
      { a: 4.18, r: 120, id: "ε-05", col: "#8DD4B8" },
      { a: 5.05, r: 150, id: "ζ-06", col: "#92ACD9" },
      { a: 5.82, r: 86, id: "Ω-07", col: "#FFF8E6" },
    ];

    function onMove(e: PointerEvent) {
      if (!c) return;
      const r = c.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * W;
      my = ((e.clientY - r.top) / r.height) * H;
      const ra = String(Math.floor((mx / W) * 24)).padStart(2, "0");
      const dec = Math.round((0.5 - my / H) * 90);
      setCoord(`RA ${ra}h · DEC ${dec >= 0 ? "+" : ""}${dec}°`);
    }

    function onLeave() {
      mx = -1;
      my = -1;
      setCoord("RA 05h35m · LOCKED");
    }

    c.addEventListener("pointermove", onMove);
    c.addEventListener("pointerleave", onLeave);

    function draw() {
      if (!ctx) return;
      t += reduced ? 0 : 0.008;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#03050F";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 210);
      bg.addColorStop(0, "rgba(238,209,151,0.12)");
      bg.addColorStop(0.55, "rgba(42,74,148,0.10)");
      bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.08);
      ctx.strokeStyle = "rgba(238,209,151,0.46)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, 188, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        const maj = i % 10 === 0;
        ctx.strokeStyle = maj ? "rgba(255,248,230,0.78)" : "rgba(238,209,151,0.26)";
        ctx.lineWidth = maj ? 1.3 : 0.7;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (maj ? 170 : 178), Math.sin(a) * (maj ? 170 : 178));
        ctx.lineTo(Math.cos(a) * 188, Math.sin(a) * 188);
        ctx.stroke();
      }
      ctx.restore();

      [52, 104, 144].forEach((r, idx) => {
        ctx.strokeStyle = idx === 1 ? "rgba(238,209,151,0.34)" : "rgba(214,228,247,0.18)";
        ctx.lineWidth = 0.9;
        if (idx === 2) ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      const sweepA = t * 0.85;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(sweepA);
      const sg = ctx.createLinearGradient(0, 0, 176, 0);
      sg.addColorStop(0, "rgba(238,209,151,0.22)");
      sg.addColorStop(1, "rgba(238,209,151,0.01)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 176, -0.36, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,248,230,0.82)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(176, 0);
      ctx.stroke();
      ctx.restore();

      nodes.forEach((p, idx) => {
        const x = cx + Math.cos(p.a) * p.r;
        const y = cy + Math.sin(p.a) * p.r;
        ctx.strokeStyle = "rgba(238,209,151,0.22)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.stroke();

        const next = nodes[(idx + 1) % nodes.length];
        const nx = cx + Math.cos(next.a) * next.r;
        const ny = cy + Math.sin(next.a) * next.r;
        ctx.strokeStyle = idx % 2 === 0 ? "rgba(214,228,247,0.28)" : "rgba(238,209,151,0.24)";
        if (idx % 2 === 1) ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          (x + nx) * 0.5 + (cx - (x + nx) * 0.5) * 0.22,
          (y + ny) * 0.5 + (cy - (y + ny) * 0.5) * 0.22,
          nx,
          ny,
        );
        ctx.stroke();
        ctx.setLineDash([]);

        const diff = Math.abs(Math.atan2(Math.sin(sweepA - p.a), Math.cos(sweepA - p.a)));
        const ping = diff < 0.42 ? 1 - diff / 0.42 : 0;
        const ng = ctx.createRadialGradient(x, y, 0.5, x, y, 11 + ping * 9);
        ng.addColorStop(0, "#FFFFFF");
        ng.addColorStop(0.35, p.col);
        ng.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(x, y, 11 + ping * 9, 0, Math.PI * 2);
        ctx.fill();
      });

      if (mx >= 0) {
        ctx.strokeStyle = "rgba(238,209,151,0.34)";
        ctx.lineWidth = 0.8;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(mx, 0);
        ctx.lineTo(mx, H);
        ctx.moveTo(0, my);
        ctx.lineTo(W, my);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#FFF8E6";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = "#040610";
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#EED197";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawStar4(ctx, cx, cy, 11, 2.2, t * 0.5, "#FFF8E6");

      if (!reduced) rafId = window.requestAnimationFrame(draw);
    }

    draw();
    return () => {
      window.cancelAnimationFrame(rafId);
      c.removeEventListener("pointermove", onMove);
      c.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="astral-viewport-shell">
      <i className="astral-vp-corner tl" aria-hidden="true" />
      <i className="astral-vp-corner tr" aria-hidden="true" />
      <i className="astral-vp-corner bl" aria-hidden="true" />
      <i className="astral-vp-corner br" aria-hidden="true" />
      <div className="astral-plate-box">
        <div className="astral-plate-hud">
          <span className="astral-plate-badge">{badge}</span>
          <span className="astral-plate-coord">{coord}</span>
        </div>
        <canvas ref={canvasRef} width={720} height={450} aria-hidden="true" />
      </div>
      <div className="astral-plate-vernier" aria-hidden="true" />
    </div>
  );
}

/**
 * 6 Museum-Grade Observatory Relic Sigils (from V9 locked master specimen)
 */
export function AstralRelicStrip() {
  const relics = [
    {
      num: "01",
      en: "SINGULARITY",
      zh: "星核奇点",
      svg: (
        <svg className="astral-relic-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle cx="44" cy="44" r="38" stroke="rgba(238,209,151,0.34)" strokeWidth="0.8" />
          <circle className="layer-cw" cx="44" cy="44" r="34" stroke="rgba(238,209,151,0.58)" strokeWidth="3" strokeDasharray="1 5.4" />
          <g className="layer-ccw">
            <circle cx="44" cy="44" r="25" stroke="rgba(214,228,247,0.44)" strokeWidth="0.9" strokeDasharray="14 5 2 5" />
            <polygon points="44,18 70,44 44,70 18,44" stroke="rgba(238,209,151,0.48)" strokeWidth="0.8" />
          </g>
          <g className="layer-core">
            <path d="M44 19 L47 41 L69 44 L47 47 L44 69 L41 47 L19 44 L41 41 Z" fill="#FFF8E6" />
            <circle cx="44" cy="44" r="3.2" fill="#050711" stroke="#EED197" strokeWidth="1" />
          </g>
        </svg>
      ),
    },
    {
      num: "02",
      en: "ECLIPSE",
      zh: "日蚀观测",
      svg: (
        <svg className="astral-relic-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle cx="44" cy="44" r="38" stroke="rgba(214,228,247,0.28)" strokeWidth="0.8" />
          <circle className="layer-cw" cx="44" cy="44" r="32" stroke="rgba(238,209,151,0.52)" strokeWidth="0.9" strokeDasharray="18 6 2 6" />
          <g className="layer-ccw">
            <ellipse cx="44" cy="44" rx="33" ry="13" stroke="rgba(214,228,247,0.38)" strokeWidth="0.8" transform="rotate(-24 44 44)" />
            <circle cx="71" cy="31" r="2.2" fill="#FFF8E6" />
          </g>
          <g className="layer-core">
            <circle cx="44" cy="44" r="18" stroke="#EED197" strokeWidth="1.2" fill="#050711" />
            <path d="M49 27 A17 17 0 1 0 49 61 A13 13 0 1 1 49 27 Z" fill="#F6F2EA" />
          </g>
        </svg>
      ),
    },
    {
      num: "03",
      en: "CAUSAL LOOM",
      zh: "因果织机",
      svg: (
        <svg className="astral-relic-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle className="layer-cw" cx="44" cy="44" r="37" stroke="rgba(238,209,151,0.42)" strokeWidth="0.8" strokeDasharray="4 4" />
          <g className="layer-ccw">
            <polygon points="44,9 79,44 44,79 9,44" stroke="rgba(238,209,151,0.62)" strokeWidth="1" />
          </g>
          <path d="M17 32 Q44 44 71 32 M17 56 Q44 44 71 56 M32 17 Q44 44 32 71 M56 17 Q44 44 56 71" stroke="rgba(214,228,247,0.70)" strokeWidth="0.9" />
          <g className="layer-core">
            <circle cx="44" cy="44" r="6" fill="#050711" stroke="#FFF8E6" strokeWidth="1.2" />
            <circle cx="44" cy="44" r="2.2" fill="#EED197" />
          </g>
        </svg>
      ),
    },
    {
      num: "04",
      en: "BIFURCATION",
      zh: "时间分叉",
      svg: (
        <svg className="astral-relic-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle cx="44" cy="44" r="37" stroke="rgba(214,228,247,0.22)" strokeWidth="0.8" />
          <circle className="layer-cw" cx="44" cy="44" r="33" stroke="rgba(238,209,151,0.40)" strokeWidth="2.2" strokeDasharray="1 7" />
          <line x1="12" y1="44" x2="36" y2="44" stroke="#8DD4B8" strokeWidth="1.6" />
          <path d="M36 44 C49 44 52 24 72 24" stroke="#EED197" strokeWidth="1.3" />
          <path d="M36 44 C49 44 52 64 72 64" stroke="#92ACD9" strokeWidth="1.3" strokeDasharray="4 3" />
          <g className="layer-core">
            <polygon points="36,36 44,44 36,52 28,44" fill="#050711" stroke="#FFF8E6" strokeWidth="1.2" />
            <circle cx="36" cy="44" r="2" fill="#8DD4B8" />
          </g>
          <circle cx="72" cy="24" r="3" fill="#EED197" />
          <circle cx="72" cy="64" r="3" fill="#92ACD9" />
        </svg>
      ),
    },
    {
      num: "05",
      en: "REALITY",
      zh: "现实锚印",
      svg: (
        <svg className="astral-relic-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle cx="44" cy="44" r="37" stroke="rgba(141,212,184,0.45)" strokeWidth="0.9" />
          <circle className="layer-cw" cx="44" cy="44" r="32" stroke="rgba(141,212,184,0.68)" strokeWidth="1" strokeDasharray="16 5 2 5" />
          <g className="layer-ccw">
            <polygon points="44,15 73,44 44,73 15,44" stroke="#8DD4B8" strokeWidth="1" fill="rgba(141,212,184,0.06)" />
          </g>
          <g className="layer-core">
            <path d="M44 26 L47 41 L62 44 L47 47 L44 62 L41 47 L26 44 L41 41 Z" fill="#8DD4B8" />
            <circle cx="44" cy="44" r="3" fill="#FFF8E6" />
          </g>
        </svg>
      ),
    },
    {
      num: "06",
      en: "SEALED",
      zh: "只读封印",
      svg: (
        <svg className="astral-relic-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle className="layer-cw" cx="44" cy="44" r="37" stroke="rgba(238,209,151,0.52)" strokeWidth="1" strokeDasharray="10 4 2 4" />
          <polygon points="44,15 69,29 69,59 44,73 19,59 19,29" stroke="rgba(238,209,151,0.56)" strokeWidth="0.9" fill="rgba(5,7,17,0.6)" />
          <g className="layer-core">
            <polygon points="44,24 60,44 44,64 28,44" stroke="#FFF8E6" strokeWidth="1.1" />
            <circle cx="44" cy="44" r="4" fill="#EED197" />
          </g>
        </svg>
      ),
    },
  ];

  return (
    <div className="astral-relic-grid" aria-label="星渊观测仪轨圣印">
      {relics.map((item) => (
        <div key={item.num} className="astral-relic-wrap">
          <div className="astral-relic-cell">
            <div className="flex w-full items-center justify-between font-mono text-[8.5px] tracking-[0.2em] text-[var(--astral-ash)]">
              <span>{item.num}</span>
              <span className="text-[var(--astral-gold)]">✦</span>
            </div>
            {item.svg}
            <div>
              <span className="block font-mono text-[9px] tracking-[0.22em] text-[var(--astral-gold)]">
                {item.en}
              </span>
              <span
                className="mt-0.5 block text-sm tracking-[0.1em] text-[var(--astral-platinum)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {item.zh}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
