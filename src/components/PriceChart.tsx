"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { priceUsd, small } from "./format";

export interface PricePoint {
  t: number;
  close: number;
}

type Range = "24h" | "7d" | "30d";
const RANGES: Range[] = ["24h", "7d", "30d"];

const PAD = { top: 16, right: 64, bottom: 24, left: 8 };

/**
 * Agent token price, one series (close in USD). Single series → no legend; the title names it.
 * Spec: 2px line, ~10% area wash, 1px recessive gridlines, end dot with a 2px surface ring,
 * value labelled at the end only, crosshair + tooltip (pointer and keyboard), table view.
 */
export function PriceChart({
  handle,
  symbol,
  initial,
  current,
  change24h,
  bare,
}: {
  handle: string;
  symbol: string;
  initial: PricePoint[];
  /** Current price (USD): the line ends here so it matches the price shown in the header. */
  current: number | null;
  /** The official 24h change, shown for the 24h range so it agrees with the header. */
  change24h: number | null;
  /** Inside another card: no card of its own, and a smaller title. */
  bare?: boolean;
}) {
  const [range, setRange] = useState<Range>("24h");
  const [series, setSeries] = useState<PricePoint[]>(initial);
  const [loading, setLoading] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Draw at the container's real pixel width so labels keep their size on phones.
  const [W, setW] = useState(640);
  const H = W < 480 ? 180 : 220;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Extend the candles with the live price so the end of the line is "now".
  const points = useMemo(() => {
    const last = series.at(-1);
    if (!current || !last || Date.now() - last.t < 60_000) return series;
    return [...series, { t: Date.now(), close: current }];
  }, [series, current]);

  useEffect(() => {
    if (range === "24h") {
      setSeries(initial);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/public/${encodeURIComponent(handle)}/price?range=${range}`)
      .then((r) => r.json())
      .then((d: { series?: PricePoint[] }) => !cancelled && setSeries(d.series ?? []))
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [range, handle, initial]);

  const geo = useMemo(() => {
    if (points.length < 2) return null;
    const closes = points.map((p) => p.close);
    let min = Math.min(...closes);
    let max = Math.max(...closes);
    if (min === max) {
      min *= 0.95;
      max *= 1.05;
    }
    const pad = (max - min) * 0.08;
    min -= pad;
    max += pad;
    // Position by time, so the live "now" point sits at its true distance from the last candle.
    const t0 = points[0].t;
    const span = Math.max(points.at(-1)!.t - t0, 1);
    const x = (i: number) => PAD.left + ((points[i].t - t0) / span) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * (H - PAD.top - PAD.bottom);
    const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.close).toFixed(1)}`).join("");
    const area = `${line}L${x(points.length - 1).toFixed(1)},${H - PAD.bottom}L${x(0).toFixed(1)},${H - PAD.bottom}Z`;
    const ticks = [0, 0.5, 1].map((f) => min + (max - min) * f);
    return { x, y, line, area, ticks };
  }, [points, W, H]);

  const fmtTime = (t: number) =>
    new Date(t).toLocaleString("en-US", range === "24h" ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", ...(range === "7d" ? { hour: "numeric" } : {}) });

  function onPointer(e: PointerEvent<SVGSVGElement>) {
    if (!geo || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    // Snap to the nearest point by x (points are time-spaced, not evenly spaced).
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(geo.x(i) - px) < Math.abs(geo.x(best) - px)) best = i;
    setHover(best);
  }

  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (!points.length) return;
    if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? points.length - 1) - 1));
    else if (e.key === "ArrowRight") setHover((h) => Math.min(points.length - 1, (h ?? 0) + 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  }

  const last = points.at(-1);
  const first = points[0];
  const change = range === "24h" && change24h != null ? change24h : first && last ? (last.close - first.close) / first.close : null;
  const shown = hover != null ? points[hover] : null;

  return (
    <div className={bare ? "price-chart" : "card price-chart"}>
      <div className="price-chart-head">
        <div>
          <h2 id={titleId} style={{ margin: 0, fontSize: bare ? 13 : undefined, fontWeight: bare ? 500 : undefined, color: bare ? "var(--fg-2)" : undefined }}>
            ${symbol} price <span className="faint" style={{ fontWeight: 400 }}>in USD</span>
          </h2>
          <div className="faint">
            {change == null ? " " : `${change >= 0 ? "+" : ""}${(change * 100).toFixed(2)}% over ${range}`}
          </div>
        </div>
        <div className="range-toggle" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r} type="button" className={`btn ${r === range ? "btn-active" : ""}`} aria-pressed={r === range} onClick={() => setRange(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div ref={boxRef} style={{ width: "100%", minWidth: 0, overflow: "hidden" }}>
      {geo ? (
        <div style={{ position: "relative", opacity: loading ? 0.5 : 1, transition: "opacity 120ms" }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            width="100%"
            role="img"
            aria-labelledby={titleId}
            tabIndex={0}
            onPointerMove={onPointer}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKey}
            onBlur={() => setHover(null)}
            style={{ display: "block", touchAction: "pan-y", outline: "none" }}
          >
            {geo.ticks.map((v, i) => (
              <g key={i}>
                <line x1={PAD.left} x2={W - PAD.right} y1={geo.y(v)} y2={geo.y(v)} className="chart-grid" />
                <text x={W - PAD.right + 6} y={geo.y(v) + 4} className="chart-tick">
                  {small(v, 3)}
                </text>
              </g>
            ))}
            <path d={geo.area} className="chart-area" />
            <path d={geo.line} className="chart-line" />
            {shown && hover != null && (
              <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={H - PAD.bottom} className="chart-crosshair" />
            )}
            {(() => {
              const i = hover ?? points.length - 1;
              return <circle cx={geo.x(i)} cy={geo.y(points[i].close)} r={4} className="chart-dot" />;
            })()}
            <text x={PAD.left} y={H - 6} className="chart-tick">
              {fmtTime(points[0].t)}
            </text>
            <text x={W - PAD.right} y={H - 6} className="chart-tick" textAnchor="end">
              now
            </text>
          </svg>
          {shown && hover != null && (
            <div
              className="chart-tooltip"
              role="status"
              style={{ left: `${(geo.x(hover) / W) * 100}%`, transform: `translateX(${geo.x(hover) > W / 2 ? "-105%" : "5%"})` }}
            >
              <strong>{priceUsd(shown.close)}</strong>
              <span className="faint">{new Date(shown.t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
            </div>
          )}
        </div>
      ) : (
        <p className="muted">{loading ? "Loading…" : "Not enough trading history yet."}</p>
      )}
      </div>

      {points.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary className="faint" style={{ cursor: "pointer" }}>
            Show as table
          </summary>
          <div className="table-wrap" style={{ maxHeight: 240, overflowY: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Close (USD)</th>
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map((p) => (
                  <tr key={p.t}>
                    <td>{new Date(p.t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</td>
                    <td>{small(p.close, 6)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
