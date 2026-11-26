import React, { useState } from "react";
import type { SessionTurnPoint, TimeBucket } from "../../server/types";
import { formatCost, formatTokens } from "../utils/format";

interface TokenActivityChartProps {
  buckets: TimeBucket[];
  showCost: boolean;
}

/**
 * Interactive SVG stacked bar chart for Cache Read, Uncached Input, and Output tokens.
 */
export function TokenActivityChart({ buckets, showCost }: TokenActivityChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!buckets.length) {
    return (
      <div className="empty-state">
        No token activity recorded in this time window.
      </div>
    );
  }

  const width = 620;
  const height = 210;
  const padTop = 14;
  const padRight = 10;
  const padBottom = 28;
  const padLeft = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const totals = buckets.map((b) => b.cacheReadTokens + b.inputTokens + b.outputTokens);
  const maxVal = Math.max(1, ...totals);
  const niceMax = computeNiceCeiling(maxVal);

  const ticks = [0, 0.33, 0.66, 1].map((ratio) => Math.round(niceMax * ratio));
  const stepX = innerW / buckets.length;
  const barW = Math.max(6, Math.min(34, stepX * 0.56));
  const labelStride = buckets.length > 14 ? Math.ceil(buckets.length / 8) : buckets.length > 9 ? 2 : 1;

  const activeBucket = hoveredIdx !== null ? buckets[hoveredIdx] : null;

  return (
    <div className="chart-wrap">
      <div className="chart-legend-row">
        <div className="legend-group">
          <span className="legend-item">
            <span className="legend-dot dot-cache" />
            Cache Read
          </span>
          <span className="legend-item">
            <span className="legend-dot dot-input" />
            Uncached Input
          </span>
          <span className="legend-item">
            <span className="legend-dot dot-output" />
            Output
          </span>
        </div>
        {activeBucket ? (
          <div className="chart-hover-readout">
            <strong>{activeBucket.label}</strong>
            <span>{formatTokens(activeBucket.cacheReadTokens + activeBucket.inputTokens + activeBucket.outputTokens)} tok</span>
            <span>{activeBucket.requestCount} turns</span>
            {showCost && <span>{formatCost(activeBucket.estimatedCostUsd)}</span>}
          </div>
        ) : (
          <div className="chart-hover-hint">Hover a bar for details</div>
        )}
      </div>

      <svg
        className="svg-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Token activity stacked bar chart"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {ticks.map((tick, idx) => {
          const y = padTop + innerH - (tick / niceMax) * innerH;
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                className="chart-gridline"
              />
              <text x={padLeft - 8} y={y + 3.5} textAnchor="end" className="chart-axis-label">
                {formatTokens(tick)}
              </text>
            </g>
          );
        })}

        {buckets.map((b, i) => {
          const total = b.cacheReadTokens + b.inputTokens + b.outputTokens;
          const x = padLeft + i * stepX + (stepX - barW) / 2;
          const cacheH = (b.cacheReadTokens / niceMax) * innerH;
          const inputH = (b.inputTokens / niceMax) * innerH;
          const outputH = (b.outputTokens / niceMax) * innerH;

          const baseY = padTop + innerH;
          const yCache = baseY - cacheH;
          const yInput = yCache - inputH;
          const yOutput = yInput - outputH;
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={b.key}
              className={`bar-group ${isHovered ? "hovered" : ""}`}
              onMouseEnter={() => setHoveredIdx(i)}
            >
              {/* Invisible hit zone for smooth hover */}
              <rect
                x={padLeft + i * stepX}
                y={padTop}
                width={stepX}
                height={innerH + padBottom}
                fill="transparent"
              />

              {isHovered && (
                <rect
                  x={x - 3}
                  y={padTop}
                  width={barW + 6}
                  height={innerH}
                  rx={4}
                  className="chart-hover-band"
                />
              )}

              {total > 0 && (
                <>
                  {cacheH > 0 && (
                    <rect
                      x={x}
                      y={yCache}
                      width={barW}
                      height={Math.max(1, cacheH)}
                      rx={2}
                      className="bar-cache"
                    />
                  )}
                  {inputH > 0 && (
                    <rect
                      x={x}
                      y={yInput}
                      width={barW}
                      height={Math.max(1.5, inputH)}
                      rx={1.5}
                      className="bar-input"
                    />
                  )}
                  {outputH > 0 && (
                    <rect
                      x={x}
                      y={yOutput}
                      width={barW}
                      height={Math.max(2, outputH)}
                      rx={2}
                      className="bar-output"
                    />
                  )}
                </>
              )}

              {i % labelStride === 0 && (
                <text
                  x={x + barW / 2}
                  y={height - 8}
                  textAnchor="middle"
                  className="chart-axis-label"
                >
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface CacheEfficiencyGaugeProps {
  hitRate: number;
  cacheReadTokens: number;
  inputTokens: number;
}

/**
 * Semi-circular arc gauge highlighting prompt cache efficiency.
 */
export function CacheEfficiencyGauge({
  hitRate,
  cacheReadTokens,
  inputTokens,
}: CacheEfficiencyGaugeProps) {
  const clamped = Math.max(0, Math.min(100, hitRate));
  const r = 52;
  const cx = 68;
  const cy = 62;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="gauge-box">
      <svg viewBox="0 0 136 78" className="gauge-svg" role="img" aria-label={`Cache hit rate ${clamped}%`}>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className="gauge-track"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="gauge-fill"
        />
        <text x={cx} y={cy - 10} textAnchor="middle" className="gauge-value">
          {clamped.toFixed(1)}%
        </text>
        <text x={cx} y={cy + 6} textAnchor="middle" className="gauge-sub">
          Hit Ratio
        </text>
      </svg>
      <div className="gauge-meta">
        <span>Cached: <strong>{formatTokens(cacheReadTokens)}</strong></span>
        <span>Uncached: <strong>{formatTokens(inputTokens)}</strong></span>
      </div>
    </div>
  );
}

interface SessionTurnsChartProps {
  turns: SessionTurnPoint[];
}

/**
 * Per-turn token progression chart inside the Session Inspector.
 */
export function SessionTurnsChart({ turns }: SessionTurnsChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (!turns.length) {
    return <div className="empty-state">No planner turns recorded in this session.</div>;
  }

  const width = 560;
  const height = 150;
  const pad = { top: 10, right: 8, bottom: 22, left: 44 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const totals = turns.map((t) => t.inputTokens + t.cacheReadTokens + t.outputTokens);
  const niceMax = computeNiceCeiling(Math.max(1, ...totals));
  const stepX = innerW / turns.length;
  const barW = Math.max(3, Math.min(20, stepX * 0.65));
  const active = hovered !== null ? turns[hovered] : null;

  return (
    <div className="chart-wrap">
      <div className="chart-legend-row">
        <span className="chart-hover-hint">
          {active
            ? `Step #${active.stepIndex} • ${active.displayModel} • In ${formatTokens(active.inputTokens)} • Cache ${formatTokens(active.cacheReadTokens)} • Out ${formatTokens(active.outputTokens)}`
            : `${turns.length} planner turns (hover a turn to inspect)`}
        </span>
      </div>
      <svg
        className="svg-chart"
        viewBox={`0 0 ${width} ${height}`}
        onMouseLeave={() => setHovered(null)}
      >
        {[0, 0.5, 1].map((ratio, idx) => {
          const val = Math.round(niceMax * ratio);
          const y = pad.top + innerH - ratio * innerH;
          return (
            <g key={idx}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart-gridline" />
              <text x={pad.left - 6} y={y + 3.5} textAnchor="end" className="chart-axis-label">
                {formatTokens(val)}
              </text>
            </g>
          );
        })}
        {turns.map((turn, idx) => {
          const x = pad.left + idx * stepX + (stepX - barW) / 2;
          const baseY = pad.top + innerH;
          const cH = (turn.cacheReadTokens / niceMax) * innerH;
          const iH = (turn.inputTokens / niceMax) * innerH;
          const oH = (turn.outputTokens / niceMax) * innerH;
          return (
            <g key={`${turn.stepIndex}-${idx}`} onMouseEnter={() => setHovered(idx)}>
              <rect x={pad.left + idx * stepX} y={pad.top} width={stepX} height={innerH} fill="transparent" />
              {cH > 0 && <rect x={x} y={baseY - cH} width={barW} height={Math.max(1, cH)} rx={1} className="bar-cache" />}
              {iH > 0 && <rect x={x} y={baseY - cH - iH} width={barW} height={Math.max(1, iH)} rx={1} className="bar-input" />}
              {oH > 0 && <rect x={x} y={baseY - cH - iH - oH} width={barW} height={Math.max(1.5, oH)} rx={1} className="bar-output" />}
            </g>
          );
        })}
        <text x={pad.left} y={height - 5} className="chart-axis-label">
          Turn 1
        </text>
        <text x={width - pad.right} y={height - 5} textAnchor="end" className="chart-axis-label">
          Turn {turns.length}
        </text>
      </svg>
    </div>
  );
}

/**
 * Multi-segment horizontal proportion pill (used for Token Composition & Storage).
 */
export function CompositionBar({
  segments,
}: {
  segments: Array<{ label: string; value: number; className: string }>;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return <div className="composition-bar empty" />;
  return (
    <div className="composition-bar" role="presentation">
      {segments.map((seg) => {
        const pct = (seg.value / total) * 100;
        if (pct <= 0) return null;
        return (
          <div
            key={seg.label}
            className={`composition-seg ${seg.className}`}
            style={{ width: `${Math.max(1.5, pct)}%` }}
            title={`${seg.label}: ${formatTokens(seg.value)} (${pct.toFixed(1)}%)`}
          />
        );
      })}
    </div>
  );
}

function computeNiceCeiling(value: number): number {
  if (value <= 10) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  if (normalized <= 1.2) return 1.2 * magnitude;
  if (normalized <= 1.5) return 1.5 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 3) return 3 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  if (normalized <= 7.5) return 7.5 * magnitude;
  return 10 * magnitude;
}
