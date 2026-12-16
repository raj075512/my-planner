"use client";
import { useState } from "react";

const fmt = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1)}K` : v.toLocaleString("en-IN"));

/** Single-series line with a crosshair + tooltip. Recessive grid, 2px line, no legend (one series). */
export function LineChart({ points, label }: { points: { day: string; value: number | null }[]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, L = 44, R = 12, T = 12, B = 28;
  const vals = points.map((p) => p.value ?? 0);
  const max = Math.max(1, ...vals);
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  const x = (i: number) => L + (points.length <= 1 ? 0 : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const idx = points.map((p, i) => (p.value == null ? -1 : i)).filter((i) => i >= 0);
  const first = idx[0] ?? 0, last = idx[idx.length - 1] ?? 0;
  const path = idx.map((i) => `${x(i)},${y(points[i]!.value!)}`).join(" L");
  const ticks = [0, 0.5, 1].map((f) => f * top);
  const every = Math.max(1, Math.ceil(points.length / 6));
  const h = hover != null ? points[hover] : null;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - L) / (W - L - R)) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 8} y={y(t) + 4} className="ax" textAnchor="end">{fmt(t)}</text></g>)}
        {points.map((p, i) => i % every === 0 && <text key={p.day} x={x(i)} y={H - 8} className="ax" textAnchor="middle">{new Date(`${p.day}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}</text>)}
        {path && <><path d={`M${path} L${x(last)},${y(0)} L${x(first)},${y(0)} Z`} className="area" /><path d={`M${path}`} className="line" /></>}
        {hover != null && h && <><line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cross" />{h.value != null && <circle cx={x(hover)} cy={y(h.value)} r={5} className="dot" />}</>}
      </svg>
      {hover != null && h && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <small>{new Date(`${h.day}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</small>
          <b>{h.value == null ? "No data" : `${h.value.toLocaleString("en-IN")} ${label.toLowerCase()}`}</b>
        </div>
      )}
    </figure>
  );
}
