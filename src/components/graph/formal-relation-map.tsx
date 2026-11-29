"use client";

import { useId, useRef, useState } from "react";
import { Button, EpistemicSigil, SurfaceCard } from "@/components/ui-foundation";
import styles from "./formal-relation-map.module.css";

export type RelationMapNode = { key: string; label: string; kind: string; description: string };
export type RelationMapEdge = {
  key: string;
  from: string;
  to: string;
  label: string;
  fields: Array<{ label: string; value: string }>;
  evidence?: React.ReactNode;
};
export type RelationMapModel = { nodes: RelationMapNode[]; edges: RelationMapEdge[] };
type Selection = { type: "node" | "edge"; key: string } | null;

export function FormalRelationMap({ model }: { model: RelationMapModel }) {
  const heading = useId();
  const [selection, setSelection] = useState<Selection>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const trigger = useRef<HTMLElement | null>(null);
  const detail = useRef<HTMLHeadingElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const node = selection?.type === "node" ? model.nodes.find((item) => item.key === selection.key) : null;
  const edge = selection?.type === "edge" ? model.edges.find((item) => item.key === selection.key) : null;
  const focusedNode = model.nodes.find((item) => item.key === focus);
  const edges = model.edges.filter((item) => !focus || item.from === focus || item.to === focus);
  const connected = new Set(edges.flatMap((item) => [item.from, item.to]));
  const nodes = model.nodes.filter((item) => !focus || item.key === focus || connected.has(item.key));
  const rows = Math.ceil(Math.max(0, nodes.length - 1) / 2);
  const height = Math.max(480, rows * 108 + 80);
  const centre = nodes.find((item) => item.kind === "本人") ?? nodes[0];
  const others = nodes.filter((item) => item !== centre);
  const positions = new Map(
    nodes.map((item) => {
      const index = others.indexOf(item);
      return [
        item.key,
        item === centre
          ? { x: 450, y: height / 2 }
          : {
              x: index % 2 ? 780 : 120,
              y: 70 + Math.floor(index / 2) * (rows > 1 ? (height - 140) / (rows - 1) : 0),
            },
      ];
    }),
  );
  const label = (key: string) => model.nodes.find((item) => item.key === key)?.label ?? "未关联人物";

  function choose(next: Selection) {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelection(next);
    window.requestAnimationFrame(() => {
      detail.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView({ block: "nearest" });
    });
  }

  function close() {
    setSelection(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function reset() {
    setFocus(null);
    setZoom(1);
    viewport.current?.scrollTo({ top: 0, left: 0 });
  }

  return (
    <section aria-labelledby={heading} className="mt-6 min-w-0 space-y-4">
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--astral-gold-dim)]">
          READ-ONLY EPHEMERIS ATLAS · 只读关系星图
        </p>
        <h2
          id={heading}
          className="mt-1 text-xl font-normal tracking-[0.03em] text-[var(--astral-platinum)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          关系图，把影响放在一起看
        </h2>
        <p className="mt-2.5 max-w-prose text-sm leading-7 text-[var(--astral-silver)]">
          仅展示当前已读取的摘要范围。选择人物或关系查看保存内容。关系只读；图上位置和连线长度不代表强弱、亲密度或现实影响大小。
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="horizon"
          disabled={!node}
          onClick={() => {
            if (node) setFocus(node.key);
          }}
        >
          聚焦所选人物
        </Button>
        <Button variant="horizon" onClick={reset}>
          恢复全图
        </Button>
        <span role="status" className="font-mono text-xs tracking-[0.08em] text-[var(--astral-ash)]">
          {focusedNode ? `聚焦：${focusedNode.label}` : "完整图谱"} · {nodes.length} 个人物 · {edges.length} 条关系
        </span>
      </div>

      <div className={styles.layout}>
        <SurfaceCard className="min-w-0 !p-4">
          <div className={styles.diagramTools}>
            <Button
              variant="ghost"
              disabled={zoom >= 2}
              onClick={() => setZoom((value) => Math.min(2, value + 0.25))}
            >
              放大图谱
            </Button>
            <Button
              variant="ghost"
              disabled={zoom <= 1}
              onClick={() => setZoom((value) => Math.max(1, value - 0.25))}
            >
              缩小图谱
            </Button>
          </div>

          <div ref={viewport} className={styles.viewport} aria-label="只读关系图谱" tabIndex={0}>
            <svg
              viewBox={`0 0 900 ${height}`}
              style={{ width: `${zoom * 100}%`, minWidth: `${720 * zoom}px` }}
              className={styles.svg}
              aria-label="当前人物关系布局"
              role="group"
            >
              {/* Decorative V9 polar astrolabe grid (does not encode edge strength) */}
              <g aria-hidden="true">
                <circle cx={450} cy={height / 2} r={115} className={styles.polarRing} />
                <circle cx={450} cy={height / 2} r={215} className={styles.polarRing} strokeDasharray="3 5" />
                <circle cx={450} cy={height / 2} r={320} className={styles.polarRing} />
                <line x1={450} y1={16} x2={450} y2={height - 16} className={styles.polarCrosshair} />
                <line x1={24} y1={height / 2} x2={876} y2={height / 2} className={styles.polarCrosshair} />
              </g>

              <g aria-hidden="true">
                {edges.map((item) => {
                  const a = positions.get(item.from);
                  const b = positions.get(item.to);
                  return a && b ? (
                    <line
                      key={item.key}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      className={selection?.key === item.key ? styles.selectedLine : styles.line}
                    />
                  ) : null;
                })}
              </g>

              {nodes.map((item) => {
                const p = positions.get(item.key)!;
                const roleClass =
                  item.kind === "本人"
                    ? styles.nodeCore
                    : item.kind.includes("平行")
                      ? styles.nodeVariant
                      : "";
                return (
                  <foreignObject key={item.key} x={p.x - 90} y={p.y - 36} width={180} height={72}>
                    <button
                      type="button"
                      className={`${styles.node} ${roleClass}`}
                      aria-pressed={node?.key === item.key}
                      onClick={() => choose({ type: "node", key: item.key })}
                    >
                      <span>{item.label}</span>
                      <small>{item.kind}</small>
                    </button>
                  </foreignObject>
                );
              })}
            </svg>
          </div>

          {!nodes.length ? <p className="py-4 text-sm text-[var(--astral-ash)]">当前没有可展示的人物。</p> : null}

          <div className={styles.lists}>
            <section>
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--astral-gold-dim)]">
                人物列表
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {nodes.map((item) => (
                  <Button
                    key={item.key}
                    variant="secondary"
                    aria-pressed={node?.key === item.key}
                    onClick={() => choose({ type: "node", key: item.key })}
                  >
                    {item.label}
                    <span className="sr-only"> · 查看人物</span>
                  </Button>
                ))}
              </div>
            </section>
            <section>
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--astral-gold-dim)]">
                关系列表
              </h3>
              <div className="mt-3 space-y-2">
                {edges.map((item) => (
                  <button
                    type="button"
                    key={item.key}
                    className={styles.edge}
                    aria-pressed={edge?.key === item.key}
                    onClick={() => choose({ type: "edge", key: item.key })}
                  >
                    <strong>
                      {label(item.from)} → {label(item.to)}
                    </strong>
                    <span>{item.label}</span>
                  </button>
                ))}
                {!edges.length ? (
                  <p className="text-sm leading-7 text-[var(--astral-ash)]">
                    当前范围没有已记录关系，保留未知。
                  </p>
                ) : null}
              </div>
            </section>
          </div>
        </SurfaceCard>

        <SurfaceCard className="min-w-0 !p-5">
          <div className="flex items-center justify-between gap-2">
            <h3
              ref={detail}
              tabIndex={-1}
              className="scroll-mt-5 text-lg font-normal text-[var(--astral-platinum)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {node ? "人物摘要" : edge ? "关系详情" : "选择一个人物或关系"}
            </h3>
            <EpistemicSigil state="reality" className="!px-2 !py-0.5 !text-[10px]">
              只读封印
            </EpistemicSigil>
          </div>

          {node ? (
            <div className="mt-4 space-y-3 text-sm leading-7">
              <h4
                className="text-lg font-normal text-[var(--astral-platinum)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {node.label}
              </h4>
              <p className="font-mono text-xs tracking-[0.1em] text-[var(--astral-gold)]">{node.kind}</p>
              <p className="text-[var(--astral-silver)]">{node.description}</p>
              <p className="text-xs text-[var(--astral-ash)]">
                直接关联 {model.edges.filter((item) => item.from === node.key || item.to === node.key).length} 条已记录关系。
              </p>
              <Button variant="horizon" onClick={() => setFocus(node.key)}>
                只看直接关联
              </Button>
            </div>
          ) : edge ? (
            <div className="mt-4 space-y-4 text-sm leading-7">
              <h4
                className="text-lg font-normal text-[var(--astral-platinum)]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {label(edge.from)} → {label(edge.to)}
              </h4>
              <p className="text-[var(--astral-gold)]">{edge.label}</p>
              <dl className="space-y-3">
                {edge.fields.map((field) => (
                  <div key={field.label}>
                    <dt className="text-xs text-[var(--astral-ash)]">{field.label}</dt>
                    <dd className="text-[var(--astral-platinum)]">{field.value}</dd>
                  </div>
                ))}
              </dl>
              {edge.evidence ?? (
                <p className="text-xs text-[var(--astral-ash)]">
                  当前摘要未提供来源明细，不用其他资料补齐。
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-7 text-[var(--astral-silver)]">
              手机可从下方列表查看同一份数据。修改人物事实请返回资料确认流程。
            </p>
          )}

          {selection ? (
            <Button variant="ghost" className="mt-4" onClick={close}>
              关闭详情
            </Button>
          ) : null}
        </SurfaceCard>
      </div>
    </section>
  );
}
