import React from "react";
import type { SessionDetailPayload } from "../../server/types";
import { formatCost, formatShortTimestamp, formatTokens } from "../utils/format";
import { SessionTurnsChart } from "./Charts";

interface SessionInspectorProps {
  detail: SessionDetailPayload | null;
  loading: boolean;
  showCost: boolean;
  onClose: () => void;
  onInspectChild: (conversationId: string) => void;
}

/**
 * Slide-over / modal detail inspector displaying turn-by-turn token growth,
 * model usage, tool frequency, child subagents, and error events for a session.
 */
export function SessionInspector({
  detail,
  loading,
  showCost,
  onClose,
  onInspectChild,
}: SessionInspectorProps) {
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel wide" onClick={(e) => e.stopPropagation()} aria-label="Session Inspector">
        <div className="drawer-header">
          <div>
            <div className="drawer-eyebrow">Session Inspector</div>
            <h2 className="drawer-title">
              {loading ? "Loading session..." : detail?.session.title ?? "Session Detail"}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close inspector">
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {loading && <div className="empty-state">Fetching turn-by-turn telemetry...</div>}

          {!loading && detail && (
            <>
              <div className="inspector-meta-row">
                <span className={`status-pill ${detail.session.isRunning ? "running" : "idle"}`}>
                  <span className="status-dot" />
                  {detail.session.isRunning ? "RUNNING" : "IDLE"}
                </span>
                <span className="workspace-pill">{detail.session.workspaceName}</span>
                <span className="mono-chip" title={detail.session.conversationId}>
                  {detail.session.conversationId.slice(0, 8)}
                </span>
              </div>

              <div className="mini-kpi-grid">
                <div className="mini-kpi">
                  <span className="kpi-label">Session Tokens</span>
                  <strong className="mono-num">{formatTokens(detail.session.totalTokens)}</strong>
                </div>
                <div className="mini-kpi">
                  <span className="kpi-label">Cache Hit</span>
                  <strong className="mono-num text-emerald">{detail.session.cacheHitRate}%</strong>
                </div>
                <div className="mini-kpi">
                  <span className="kpi-label">Turns / Tools</span>
                  <strong className="mono-num">
                    {detail.session.requestCount} / {detail.session.toolCallCount}
                  </strong>
                </div>
                {showCost && (
                  <div className="mini-kpi">
                    <span className="kpi-label">Est. Cost</span>
                    <strong className="mono-num">{formatCost(detail.session.estimatedCostUsd)}</strong>
                  </div>
                )}
              </div>

              <div className="inspector-section">
                <h3>Turn-by-Turn Token Progression</h3>
                <SessionTurnsChart turns={detail.turns} />
              </div>

              {detail.modelBreakdown.length > 0 && (
                <div className="inspector-section">
                  <h3>Models Used</h3>
                  <div className="compact-list">
                    {detail.modelBreakdown.map((m) => (
                      <div key={m.modelId} className="compact-list-row">
                        <span>{m.displayName}</span>
                        <span className="mono-num muted">
                          {m.requestCount} turns • {formatTokens(m.totalTokens)} ({m.cacheHitRate}% cache)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detail.toolBreakdown.length > 0 && (
                <div className="inspector-section">
                  <h3>Tools Invoked</h3>
                  <div className="tag-cloud">
                    {detail.toolBreakdown.slice(0, 14).map((t) => (
                      <span key={t.name} className="tool-chip">
                        <code>{t.name}</code>
                        <span className="mono-num">{t.callCount}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {detail.session.children.length > 0 && (
                <div className="inspector-section">
                  <h3>Subagent Children ({detail.session.children.length})</h3>
                  <div className="compact-list">
                    {detail.session.children.map((child) => (
                      <button
                        key={child.conversationId}
                        type="button"
                        className="compact-list-row clickable"
                        onClick={() => onInspectChild(child.conversationId)}
                      >
                        <span className="truncate">{child.title}</span>
                        <span className="mono-num muted">
                          {formatTokens(child.totalTokens)} • {child.requestCount} turns →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {detail.errors.length > 0 && (
                <div className="inspector-section">
                  <h3>Errors ({detail.errors.length})</h3>
                  <div className="error-list">
                    {detail.errors.map((err, i) => (
                      <div key={`${err.stepIndex}-${i}`} className="error-item">
                        <div className="error-item-meta">
                          Step #{err.stepIndex} • {formatShortTimestamp(err.createdAt)}
                        </div>
                        <div className="error-item-msg">{err.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
