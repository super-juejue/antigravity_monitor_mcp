import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp, useHostStyles } from "@modelcontextprotocol/ext-apps/react";
import type {
  DashboardPayload,
  DashboardView,
  MonitorPreferences,
  SessionDetailPayload,
  SessionSummary,
  StorageStats,
  TimeRange,
} from "../server/types";
import {
  CacheEfficiencyGauge,
  CompositionBar,
  TokenActivityChart,
} from "./components/Charts";
import { SessionInspector } from "./components/SessionInspector";
import { SettingsDrawer } from "./components/SettingsDrawer";
import {
  formatBytes,
  formatCost,
  formatRelativeTime,
  formatTokens,
} from "./utils/format";

type PrimaryTab = "overview" | "models" | "sessions" | "tools";

const RANGES: Array<{ value: TimeRange; label: string }> = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "all", label: "All" },
];

const TABS: Array<{ id: PrimaryTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "models", label: "Models" },
  { id: "sessions", label: "Sessions" },
  { id: "tools", label: "Tools & Storage" },
];

function mapInitialViewToTab(view?: DashboardView): PrimaryTab {
  if (view === "models") return "models";
  if (view === "sessions") return "sessions";
  if (view === "tools" || view === "storage") return "tools";
  return "overview";
}

function BrandMark() {
  return (
    <svg className="brand-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <polygon
        points="16,3 28,25 4,25"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <ellipse
        cx="16"
        cy="17"
        rx="11"
        ry="5.5"
        stroke="#38BDF8"
        strokeWidth="1.8"
        transform="rotate(-22 16 17)"
      />
      <circle cx="16" cy="17" r="2.6" fill="#10B981" />
    </svg>
  );
}

export function App() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [storage, setStorage] = useState<StorageStats | null>(null);
  const [activeTab, setActiveTab] = useState<PrimaryTab>("overview");
  const [range, setRange] = useState<TimeRange>("7d");
  const [workspace, setWorkspace] = useState<string>("");
  const [sessionMode, setSessionMode] = useState<"sessions" | "projects">("sessions");
  const [sessionQuery, setSessionQuery] = useState<string>("");
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});

  const [loading, setLoading] = useState<boolean>(true);
  const [storageLoading, setStorageLoading] = useState<boolean>(false);
  const [savingPrefs, setSavingPrefs] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [inspectedDetail, setInspectedDetail] = useState<SessionDetailPayload | null>(null);
  const [inspectorLoading, setInspectorLoading] = useState<boolean>(false);

  const [toast, setToast] = useState<string | null>(null);
  const [toolError, setToolError] = useState<string | null>(null);

  const inFlightRefreshRef = useRef(false);

  const { app, isConnected, error } = useApp({
    appInfo: { name: "antigravity-monitor", version: "0.1.0" },
    capabilities: {},
    onAppCreated: (createdApp) => {
      createdApp.ontoolinput = (input) => {
        const args = (input.arguments ?? {}) as {
          range?: TimeRange;
          view?: DashboardView;
          workspace?: string;
        };
        if (args.view) {
          setActiveTab(mapInitialViewToTab(args.view));
        }
        setLoading(true);
      };

      createdApp.ontoolresult = (result) => {
        const structured = result.structuredContent as
          | (DashboardPayload & { initialView?: DashboardView })
          | undefined;
        if (structured && structured.overview) {
          setData(structured);
          setRange(structured.range);
          setWorkspace(structured.workspaceFilter ?? "");
          if (structured.initialView) {
            setActiveTab(mapInitialViewToTab(structured.initialView));
          }
          setToolError(null);
        }
        setLoading(false);
      };

      createdApp.ontoolcancelled = () => {
        setLoading(false);
      };
    },
  });

  useHostStyles(app, app?.getHostContext());

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const fetchDashboard = useCallback(
    async (nextRange: TimeRange, nextWorkspace: string, silent = false) => {
      if (!app || inFlightRefreshRef.current) return;
      inFlightRefreshRef.current = true;
      if (!silent) setLoading(true);
      try {
        const res = await app.callServerTool({
          name: "app_get_dashboard_data",
          arguments: {
            range: nextRange,
            workspace: nextWorkspace || null,
          },
        });
        const structured = res.structuredContent as DashboardPayload | undefined;
        if (structured && structured.overview) {
          setData(structured);
          setToolError(null);
        }
      } catch (err) {
        setToolError(err instanceof Error ? err.message : String(err));
      } finally {
        inFlightRefreshRef.current = false;
        if (!silent) setLoading(false);
      }
    },
    [app],
  );

  const fetchStorage = useCallback(async () => {
    if (!app) return;
    setStorageLoading(true);
    try {
      const res = await app.callServerTool({
        name: "app_get_storage_stats",
        arguments: {},
      });
      const structured = res.structuredContent as StorageStats | undefined;
      if (structured && structured.categories) {
        setStorage(structured);
      }
    } catch (err) {
      setToolError(err instanceof Error ? err.message : String(err));
    } finally {
      setStorageLoading(false);
    }
  }, [app]);

  const inspectSession = useCallback(
    async (conversationId: string) => {
      if (!app) return;
      setInspectedId(conversationId);
      setInspectorLoading(true);
      setInspectedDetail(null);
      try {
        const res = await app.callServerTool({
          name: "app_get_session_detail",
          arguments: { conversationId },
        });
        if (res.isError) {
          setToolError("Could not load session details.");
          setInspectedId(null);
          return;
        }
        const structured = res.structuredContent as SessionDetailPayload | undefined;
        if (structured && structured.session) {
          setInspectedDetail(structured);
        }
      } catch (err) {
        setToolError(err instanceof Error ? err.message : String(err));
        setInspectedId(null);
      } finally {
        setInspectorLoading(false);
      }
    },
    [app],
  );

  const handleSavePreferences = useCallback(
    async (patch: Partial<MonitorPreferences>) => {
      if (!app) return;
      setSavingPrefs(true);
      try {
        await app.callServerTool({
          name: "app_save_preferences",
          arguments: patch,
        });
        await fetchDashboard(range, workspace, true);
        showToast("Preferences saved.");
      } catch (err) {
        setToolError(err instanceof Error ? err.message : String(err));
      } finally {
        setSavingPrefs(false);
      }
    },
    [app, fetchDashboard, range, workspace, showToast],
  );

  // Fallback load if connected without an initial tool result.
  useEffect(() => {
    if (isConnected && app && !data) {
      void fetchDashboard(range, workspace);
    }
  }, [isConnected, app, data, range, workspace, fetchDashboard]);

  // Auto-scan local storage the first time the user opens the Tools & Storage tab.
  useEffect(() => {
    if (activeTab === "tools" && isConnected && app && !storage && !storageLoading) {
      void fetchStorage();
    }
  }, [activeTab, isConnected, app, storage, storageLoading, fetchStorage]);

  // Optional periodic live polling controlled by user preference.
  const autoRefreshSeconds = data?.preferences.autoRefreshSeconds ?? 0;
  useEffect(() => {
    if (!isConnected || !app || autoRefreshSeconds <= 0) return;
    const timer = window.setInterval(() => {
      void fetchDashboard(range, workspace, true);
    }, autoRefreshSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [isConnected, app, autoRefreshSeconds, range, workspace, fetchDashboard]);

  const canUpdateModelContext = Boolean(app?.getHostCapabilities()?.updateModelContext);

  const handleAttachSnapshot = async () => {
    if (!app || !data) return;
    const lines = [
      `Antigravity Desktop Usage Snapshot (${data.range}, ${data.workspaceFilter ?? "all workspaces"}):`,
      `- Total Tokens: ${formatTokens(data.overview.totalTokens)} (Input: ${formatTokens(data.overview.inputTokens)}, Cache Read: ${formatTokens(data.overview.cacheReadTokens)}, Output: ${formatTokens(data.overview.outputTokens)})`,
      `- Cache Hit Rate: ${data.overview.cacheHitRate}%`,
      `- Sessions: ${data.overview.totalSessions} (${data.overview.topLevelSessions} main, ${data.overview.subagentSessions} subagents, ${data.overview.activeSessions} running)`,
      `- Activity: ${data.overview.requestCount} turns, ${data.overview.toolCallCount} tool calls, ${data.overview.errorCount} errors`,
    ];
    if (data.preferences.showEstimatedCost) {
      lines.push(`- Estimated Cost: ${formatCost(data.overview.estimatedCostUsd)}`);
    }
    if (data.models[0]) {
      lines.push(`- Top Model: ${data.models[0].displayName} (${data.models[0].sharePercent}%)`);
    }
    await app.updateModelContext({
      content: [{ type: "text", text: lines.join("\n") }],
    });
    showToast("Usage snapshot attached to your next chat message.");
  };

  const toggleExpandParent = (conversationId: string) => {
    setExpandedParents((prev) => ({ ...prev, [conversationId]: !prev[conversationId] }));
  };

  const filteredSessions = useMemo(() => {
    if (!data) return [];
    const q = sessionQuery.trim().toLowerCase();
    if (!q) return data.sessions;
    return data.sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.workspaceName.toLowerCase().includes(q) ||
        s.primaryModel.toLowerCase().includes(q) ||
        s.conversationId.toLowerCase().includes(q),
    );
  }, [data, sessionQuery]);

  // Budget bar calculation for active 24h or 7d window.
  const activeBudget = useMemo(() => {
    if (!data) return null;
    if (range === "24h" && data.preferences.dailyTokenBudget) {
      return {
        label: "Daily Token Budget",
        limit: data.preferences.dailyTokenBudget,
        used: data.overview.totalTokens,
      };
    }
    if (range === "7d" && data.preferences.weeklyTokenBudget) {
      return {
        label: "Weekly Token Budget",
        limit: data.preferences.weeklyTokenBudget,
        used: data.overview.totalTokens,
      };
    }
    return null;
  }, [data, range]);

  const showCost = data?.preferences.showEstimatedCost ?? true;

  if (error) {
    return (
      <div className="monitor-shell">
        <div className="banner danger">Unable to connect to Antigravity host: {error.message}</div>
      </div>
    );
  }

  return (
    <div className="monitor-shell">
      {/* Top Telemetry Header */}
      <header className="top-bar">
        <div className="brand-group">
          <BrandMark />
          <div className="brand-copy">
            <div className="brand-title-row">
              <h1>Antigravity Usage Monitor</h1>
              {data && (
                <span className={`live-pill ${data.overview.activeSessions > 0 ? "active" : ""}`}>
                  <span className="live-dot" />
                  {data.overview.activeSessions > 0
                    ? `${data.overview.activeSessions} Running • Live`
                    : "Idle"}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="toolbar">
          <div className="segmented-control" role="group" aria-label="Time range">
            {RANGES.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`seg-btn ${range === item.value ? "active" : ""}`}
                disabled={loading || !isConnected}
                onClick={() => {
                  setRange(item.value);
                  void fetchDashboard(item.value, workspace);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            className="select"
            aria-label="Filter by workspace"
            value={workspace}
            disabled={loading || !isConnected}
            onChange={(e) => {
              const next = e.target.value;
              setWorkspace(next);
              void fetchDashboard(range, next);
            }}
          >
            <option value="">All Workspaces</option>
            {(data?.availableWorkspaces ?? []).map((ws) => (
              <option key={ws} value={ws}>
                {ws}
              </option>
            ))}
          </select>

          {canUpdateModelContext && (
            <button
              type="button"
              className="btn ghost"
              disabled={!data}
              onClick={() => void handleAttachSnapshot()}
              title="Attach current usage summary to your next chat message"
            >
              Attach Snapshot
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            disabled={loading || !isConnected}
            onClick={() => void fetchDashboard(range, workspace)}
            title="Refresh metrics"
            aria-label="Refresh metrics"
          >
            <span className={loading ? "spin" : ""}>↻</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            disabled={!data}
            onClick={() => setSettingsOpen(true)}
            title="Monitor settings"
            aria-label="Monitor settings"
          >
            ⚙
          </button>
        </div>
      </header>

      {/* Underline Sub-Navigation */}
      <nav className="tab-bar" aria-label="Dashboard sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
        <div className="tab-spacer" />
        {data && (
          <span className="sync-meta hide-narrow">
            {autoRefreshSeconds > 0 ? `Auto ${autoRefreshSeconds}s • ` : ""}
            {data.dataSourceHealth.transcriptCount} logs
          </span>
        )}
      </nav>

      {toolError && <div className="banner danger">{toolError}</div>}
      {toast && <div className="banner info">{toast}</div>}

      {!data && (
        <div className="card empty-state">
          {isConnected ? "Collecting local Antigravity telemetry..." : "Connecting to Antigravity host..."}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {data && activeTab === "overview" && (
        <div className="view-stack">
          {/* KPI Strip */}
          <section className={`kpi-grid ${showCost ? "cols-5" : "cols-4"}`}>
            <div className="kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Total Tokens</span>
              </div>
              <div className="kpi-value mono-num">{formatTokens(data.overview.totalTokens)}</div>
              <CompositionBar
                segments={[
                  { label: "Cache Read", value: data.overview.cacheReadTokens, className: "seg-cache" },
                  { label: "Uncached Input", value: data.overview.inputTokens, className: "seg-input" },
                  { label: "Output", value: data.overview.outputTokens, className: "seg-output" },
                ]}
              />
              <div className="kpi-sub mono-num">
                {formatTokens(data.overview.inputTokens)} in • {formatTokens(data.overview.cacheReadTokens)} cache • {formatTokens(data.overview.outputTokens)} out
              </div>
            </div>

            <div className="kpi-card accent-emerald">
              <div className="kpi-head">
                <span className="kpi-label">Cache Hit Rate</span>
              </div>
              <div className="kpi-value mono-num text-emerald">{data.overview.cacheHitRate}%</div>
              <div className="slim-track">
                <div
                  className="slim-fill emerald"
                  style={{ width: `${Math.min(100, data.overview.cacheHitRate)}%` }}
                />
              </div>
              <div className="kpi-sub">Prompt context reuse efficiency</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Sessions</span>
              </div>
              <div className="kpi-value mono-num">{data.overview.totalSessions}</div>
              <div className="kpi-sub">
                {data.overview.topLevelSessions} main • {data.overview.subagentSessions} subagents • {data.overview.activeSessions} active
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Model Turns</span>
              </div>
              <div className="kpi-value mono-num">
                {data.overview.requestCount.toLocaleString("en-US")}
              </div>
              <div className="kpi-sub">
                {data.overview.toolCallCount.toLocaleString("en-US")} tool calls • {data.overview.errorRate}% errors
              </div>
            </div>

            {showCost && (
              <div className="kpi-card">
                <div className="kpi-head">
                  <span className="kpi-label">Est. Cost</span>
                  <button
                    type="button"
                    className="micro-badge"
                    onClick={() => setSettingsOpen(true)}
                  >
                    Configurable
                  </button>
                </div>
                <div className="kpi-value mono-num">{formatCost(data.overview.estimatedCostUsd)}</div>
                <div className="kpi-sub">Estimated from local rates</div>
              </div>
            )}
          </section>

          {/* Optional Budget Progress Bar */}
          {activeBudget && (
            <section className="card budget-card">
              <div className="budget-row">
                <span className="section-title-sm">{activeBudget.label}</span>
                <span className="mono-num muted">
                  {formatTokens(activeBudget.used)} / {formatTokens(activeBudget.limit)} (
                  {Math.round((activeBudget.used / activeBudget.limit) * 100)}%)
                </span>
              </div>
              <div className="slim-track tall">
                <div
                  className={`slim-fill ${activeBudget.used > activeBudget.limit ? "danger" : "sky"}`}
                  style={{ width: `${Math.min(100, (activeBudget.used / activeBudget.limit) * 100)}%` }}
                />
              </div>
            </section>
          )}

          {/* Middle 65/35 Split */}
          <section className="split-grid">
            <div className="card">
              <div className="card-header">
                <h2>Token Activity ({range === "24h" ? "Hourly" : range === "all" ? "All Time" : range.toUpperCase()})</h2>
              </div>
              <TokenActivityChart buckets={data.timeline} showCost={showCost} />
            </div>

            <div className="card model-dist-card">
              <div className="card-header">
                <h2>Cache & Model Split</h2>
                <button type="button" className="link-btn" onClick={() => setActiveTab("models")}>
                  All models →
                </button>
              </div>
              <CacheEfficiencyGauge
                hitRate={data.overview.cacheHitRate}
                cacheReadTokens={data.overview.cacheReadTokens}
                inputTokens={data.overview.inputTokens}
              />
              <div className="model-bars">
                {data.models.slice(0, 4).map((m) => (
                  <div key={m.modelId} className="model-bar-item">
                    <div className="model-bar-head">
                      <span className="truncate">{m.displayName}</span>
                      <span className="mono-num">{m.sharePercent}%</span>
                    </div>
                    <div className="model-bar-row">
                      <div className="slim-track">
                        <div className="slim-fill sky" style={{ width: `${Math.max(2, m.sharePercent)}%` }} />
                      </div>
                      <span className="cache-tag mono-num">{m.cacheHitRate}% cache</span>
                    </div>
                  </div>
                ))}
                {data.models.length === 0 && <div className="empty-state sm">No model usage yet.</div>}
              </div>
            </div>
          </section>

          {/* Bottom Active & Top Sessions */}
          <section className="card">
            <div className="card-header">
              <h2>Active & Top Sessions</h2>
              <button type="button" className="link-btn" onClick={() => setActiveTab("sessions")}>
                View all ({data.sessions.length}) →
              </button>
            </div>
            <SessionTable
              sessions={data.sessions.slice(0, 8)}
              showCost={showCost}
              expandedParents={expandedParents}
              onToggleExpand={toggleExpandParent}
              onInspect={inspectSession}
            />
          </section>
        </div>
      )}

      {/* TAB 2: MODELS */}
      {data && activeTab === "models" && (
        <div className="view-stack">
          <section className="card">
            <div className="card-header">
              <h2>Model Breakdown ({data.models.length})</h2>
              <button type="button" className="btn ghost sm" onClick={() => setSettingsOpen(true)}>
                Edit Pricing Rates
              </button>
            </div>
            {data.models.length === 0 ? (
              <div className="empty-state">No model turns found for this filter.</div>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th className="num">Turns</th>
                      <th className="num hide-narrow">Uncached In</th>
                      <th className="num hide-narrow">Cache Read</th>
                      <th className="num hide-narrow">Output</th>
                      <th className="num">Total</th>
                      <th className="num">Cache %</th>
                      <th className="num">Share</th>
                      {showCost && <th className="num">Est. Cost</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.models.map((m) => (
                      <tr key={m.modelId}>
                        <td>
                          <div className="cell-title">
                            {m.displayName}
                            {m.isCustomRate && <span className="micro-badge inline">Custom</span>}
                          </div>
                          <div className="mono-sub">{m.modelId}</div>
                        </td>
                        <td className="num mono-num">{m.requestCount.toLocaleString("en-US")}</td>
                        <td className="num mono-num hide-narrow">{formatTokens(m.inputTokens)}</td>
                        <td className="num mono-num hide-narrow">{formatTokens(m.cacheReadTokens)}</td>
                        <td className="num mono-num hide-narrow">{formatTokens(m.outputTokens)}</td>
                        <td className="num mono-num strong">{formatTokens(m.totalTokens)}</td>
                        <td className="num mono-num text-emerald">{m.cacheHitRate}%</td>
                        <td className="num mono-num">{m.sharePercent}%</td>
                        {showCost && (
                          <td className="num mono-num">{formatCost(m.estimatedCostUsd)}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: SESSIONS & PROJECTS */}
      {data && activeTab === "sessions" && (
        <div className="view-stack">
          <section className="card">
            <div className="card-header wrap">
              <div className="segmented-control">
                <button
                  type="button"
                  className={`seg-btn ${sessionMode === "sessions" ? "active" : ""}`}
                  onClick={() => setSessionMode("sessions")}
                >
                  Sessions ({data.sessions.length})
                </button>
                <button
                  type="button"
                  className={`seg-btn ${sessionMode === "projects" ? "active" : ""}`}
                  onClick={() => setSessionMode("projects")}
                >
                  Workspaces ({data.projects.length})
                </button>
              </div>
              {sessionMode === "sessions" && (
                <input
                  type="search"
                  className="search-input"
                  placeholder="Filter sessions, workspaces, models..."
                  value={sessionQuery}
                  onChange={(e) => setSessionQuery(e.target.value)}
                />
              )}
            </div>

            {sessionMode === "sessions" ? (
              <SessionTable
                sessions={filteredSessions}
                showCost={showCost}
                expandedParents={expandedParents}
                onToggleExpand={toggleExpandParent}
                onInspect={inspectSession}
              />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Workspace</th>
                      <th className="num">Sessions</th>
                      <th className="num hide-narrow">Subagents</th>
                      <th className="num">Cache %</th>
                      <th className="num">Total Tokens</th>
                      {showCost && <th className="num">Est. Cost</th>}
                      <th className="num hide-narrow">Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.projects.map((p) => (
                      <tr
                        key={p.workspaceName}
                        className="clickable-row"
                        onClick={() => {
                          setWorkspace(p.workspaceName);
                          setActiveTab("overview");
                          void fetchDashboard(range, p.workspaceName);
                        }}
                      >
                        <td>
                          <span className="workspace-pill">{p.workspaceName}</span>
                        </td>
                        <td className="num mono-num">{p.sessionCount}</td>
                        <td className="num mono-num hide-narrow">{p.subagentCount}</td>
                        <td className="num mono-num text-emerald">{p.cacheHitRate}%</td>
                        <td className="num mono-num strong">{formatTokens(p.totalTokens)}</td>
                        {showCost && (
                          <td className="num mono-num">{formatCost(p.estimatedCostUsd)}</td>
                        )}
                        <td className="num muted hide-narrow">{formatRelativeTime(p.lastActiveAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: TOOLS & STORAGE */}
      {data && activeTab === "tools" && (
        <div className="view-stack">
          <section className="split-grid even">
            <div className="card">
              <div className="card-header">
                <h2>Top Tool Invocations ({data.overview.toolCallCount.toLocaleString("en-US")})</h2>
              </div>
              {data.tools.length === 0 ? (
                <div className="empty-state">No tool calls recorded in this window.</div>
              ) : (
                <div className="rank-list">
                  {data.tools.slice(0, 15).map((tool) => {
                    const maxCalls = data.tools[0]?.callCount || 1;
                    const widthPct = Math.max(3, (tool.callCount / maxCalls) * 100);
                    return (
                      <div key={tool.name} className="rank-item">
                        <div className="rank-head">
                          <code className="tool-code">{tool.name}</code>
                          <span className="mono-num muted">
                            {tool.callCount.toLocaleString("en-US")} ({tool.sharePercent}%)
                          </span>
                        </div>
                        <div className="slim-track">
                          <div className="slim-fill indigo" style={{ width: `${widthPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Local Storage Footprint</h2>
                <button
                  type="button"
                  className="btn ghost sm"
                  disabled={storageLoading}
                  onClick={() => void fetchStorage()}
                >
                  {storageLoading ? "Scanning..." : "Rescan"}
                </button>
              </div>
              {storage ? (
                <>
                  <div className="storage-hero">
                    <span className="mono-num storage-total">{formatBytes(storage.totalBytes)}</span>
                    <span className="mono-sub truncate" title={storage.antigravityDir}>
                      {storage.antigravityDir}
                    </span>
                  </div>
                  <CompositionBar
                    segments={storage.categories.slice(0, 5).map((cat, idx) => ({
                      label: cat.label,
                      value: cat.bytes,
                      className: `seg-store-${idx}`,
                    }))}
                  />
                  <div className="table-scroll" style={{ marginTop: 12 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Directory / Store</th>
                          <th className="num">Files</th>
                          <th className="num">Size</th>
                          <th className="num">Share</th>
                        </tr>
                      </thead>
                      <tbody>
                        {storage.categories.map((cat, idx) => (
                          <tr key={cat.name}>
                            <td>
                              <span className={`legend-dot seg-store-${Math.min(idx, 4)}`} />
                              {cat.label}
                            </td>
                            <td className="num mono-num">{cat.fileCount.toLocaleString("en-US")}</td>
                            <td className="num mono-num strong">{formatBytes(cat.bytes)}</td>
                            <td className="num mono-num">{cat.sharePercent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="empty-state">Scanning ~/.gemini/antigravity...</div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Session Inspector Drawer */}
      {inspectedId && (
        <SessionInspector
          detail={inspectedDetail}
          loading={inspectorLoading}
          showCost={showCost}
          onClose={() => {
            setInspectedId(null);
            setInspectedDetail(null);
          }}
          onInspectChild={(childId) => void inspectSession(childId)}
        />
      )}

      {/* Settings Drawer */}
      {settingsOpen && data && (
        <SettingsDrawer
          preferences={data.preferences}
          models={data.models}
          saving={savingPrefs}
          onSave={handleSavePreferences}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

interface SessionTableProps {
  sessions: SessionSummary[];
  showCost: boolean;
  expandedParents: Record<string, boolean>;
  onToggleExpand: (id: string) => void;
  onInspect: (id: string) => void;
}

function SessionTable({
  sessions,
  showCost,
  expandedParents,
  onToggleExpand,
  onInspect,
}: SessionTableProps) {
  if (!sessions.length) {
    return <div className="empty-state">No sessions match this filter.</div>;
  }

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Session Name</th>
            <th className="hide-narrow">Workspace</th>
            <th>Status</th>
            <th className="hide-narrow">Subagents</th>
            <th className="num hide-narrow">Cache %</th>
            <th className="num">Tokens</th>
            {showCost && <th className="num">Est. Cost</th>}
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const expanded = Boolean(expandedParents[s.conversationId]);
            return (
              <React.Fragment key={s.conversationId}>
                <tr className="clickable-row" onClick={() => onInspect(s.conversationId)}>
                  <td>
                    <div className="session-name-cell">
                      <span className="cell-title truncate" title={s.title}>
                        {s.title}
                      </span>
                      <span className="mono-sub">
                        {s.primaryModel} • {formatRelativeTime(s.lastActiveAt)}
                      </span>
                    </div>
                  </td>
                  <td className="hide-narrow">
                    <span className="workspace-pill">{s.workspaceName}</span>
                  </td>
                  <td>
                    <span className={`status-pill ${s.isRunning ? "running" : "idle"}`}>
                      <span className="status-dot" />
                      {s.isRunning ? "RUNNING" : "IDLE"}
                    </span>
                  </td>
                  <td className="hide-narrow">
                    {s.subagentCount > 0 ? (
                      <button
                        type="button"
                        className="subagent-toggle"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleExpand(s.conversationId);
                        }}
                      >
                        <span className={`chev ${expanded ? "open" : ""}`}>▸</span>+{s.subagentCount}{" "}
                        subagent{s.subagentCount === 1 ? "" : "s"}
                      </button>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td className="num mono-num hide-narrow">{s.cacheHitRate}%</td>
                  <td className="num mono-num strong">{formatTokens(s.rolledUpTokens)}</td>
                  {showCost && (
                    <td className="num mono-num">{formatCost(s.rolledUpCostUsd)}</td>
                  )}
                </tr>

                {expanded &&
                  s.children.map((child) => (
                    <tr
                      key={child.conversationId}
                      className="child-row clickable-row"
                      onClick={() => onInspect(child.conversationId)}
                    >
                      <td colSpan={2}>
                        <div className="child-title">
                          <span className="child-branch">└</span>
                          <span className="truncate">{child.title}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`status-pill ${child.isRunning ? "running" : "idle"}`}>
                          <span className="status-dot" />
                          {child.isRunning ? "RUNNING" : "IDLE"}
                        </span>
                      </td>
                      <td className="hide-narrow muted">{child.requestCount} turns</td>
                      <td className="num mono-num hide-narrow">{child.cacheHitRate}%</td>
                      <td className="num mono-num">{formatTokens(child.totalTokens)}</td>
                      {showCost && (
                        <td className="num mono-num">{formatCost(child.estimatedCostUsd)}</td>
                      )}
                    </tr>
                  ))}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
