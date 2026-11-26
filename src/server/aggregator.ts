import {
  estimateCostUsd,
  formatModelDisplayName,
  resolveModelRate,
} from "./preferences.js";
import type {
  ConversationMeta,
  DashboardPayload,
  ModelMetrics,
  MonitorPreferences,
  OverviewMetrics,
  ParsedTranscript,
  PlannerEvent,
  ProjectMetrics,
  SessionChildSummary,
  SessionDetailPayload,
  SessionSummary,
  TimeBucket,
  TimeRange,
  ToolMetrics,
} from "./types.js";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function getRangeCutoffMs(range: TimeRange, nowMs: number): number | null {
  switch (range) {
    case "24h":
      return nowMs - 24 * HOUR_MS;
    case "7d":
      return nowMs - 7 * DAY_MS;
    case "30d":
      return nowMs - 30 * DAY_MS;
    case "all":
      return null;
  }
}

function computeCacheHitRate(inputTokens: number, cacheReadTokens: number): number {
  const denom = inputTokens + cacheReadTokens;
  if (denom <= 0) return 0;
  return Math.round((cacheReadTokens / denom) * 1000) / 10;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getBucketKeyAndLabel(timestampMs: number, range: TimeRange): { key: string; label: string } {
  const date = new Date(timestampMs);
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  if (range === "24h") {
    const hour = pad2(date.getUTCHours());
    return {
      key: `${year}-${month}-${day}T${hour}`,
      label: `${hour}:00`,
    };
  }
  return {
    key: `${year}-${month}-${day}`,
    label: `${month}-${day}`,
  };
}

function roundCost(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function fallbackMeta(conversationId: string): ConversationMeta {
  return {
    conversationId,
    title: `Session ${conversationId.slice(0, 8)}`,
    stepCount: 0,
    lastModifiedTime: "",
    workspaceUris: [],
    workspaceName: "No Workspace",
    status: "UNKNOWN",
    isRunning: false,
    projectId: "",
    parentConversationId: "",
    nestingDepth: 0,
    killed: false,
  };
}

/**
 * Aggregates collected transcripts and conversation metadata into the full
 * dashboard payload for a given time window and optional workspace filter.
 */
export function aggregateDashboard(params: {
  transcripts: ParsedTranscript[];
  conversations: Map<string, ConversationMeta>;
  sqliteAvailable: boolean;
  antigravityDir: string;
  preferences: MonitorPreferences;
  range: TimeRange;
  workspaceFilter?: string | null;
  nowMs?: number;
}): DashboardPayload {
  const nowMs = params.nowMs ?? Date.now();
  const cutoffMs = getRangeCutoffMs(params.range, nowMs);
  const workspaceFilter = params.workspaceFilter?.trim() || null;

  const availableWorkspacesSet = new Set<string>();
  for (const meta of params.conversations.values()) {
    if (meta.workspaceName) {
      availableWorkspacesSet.add(meta.workspaceName);
    }
  }

  // Filter transcripts and planner events by workspace and time window.
  const filteredByConversation = new Map<
    string,
    {
      meta: ConversationMeta;
      transcript: ParsedTranscript;
      events: PlannerEvent[];
    }
  >();

  for (const transcript of params.transcripts) {
    const meta = params.conversations.get(transcript.conversationId) ?? fallbackMeta(transcript.conversationId);
    if (meta.workspaceName) {
      availableWorkspacesSet.add(meta.workspaceName);
    }
    if (workspaceFilter && meta.workspaceName !== workspaceFilter) {
      continue;
    }

    const events =
      cutoffMs === null
        ? transcript.plannerEvents
        : transcript.plannerEvents.filter((ev) => ev.timestampMs >= cutoffMs);

    if (events.length === 0 && !meta.isRunning) {
      continue;
    }
    filteredByConversation.set(transcript.conversationId, { meta, transcript, events });
  }

  // Accumulators
  let totalInput = 0;
  let totalCacheRead = 0;
  let totalOutput = 0;
  let totalCostUsd = 0;
  let requestCount = 0;
  let userPromptCount = 0;
  let toolCallCount = 0;
  let errorCount = 0;
  let topLevelSessions = 0;
  let subagentSessions = 0;
  let activeSessions = 0;

  const timelineMap = new Map<string, TimeBucket>();
  const modelMap = new Map<
    string,
    {
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      requestCount: number;
      estimatedCostUsd: number;
    }
  >();
  const projectMap = new Map<
    string,
    {
      workspaceName: string;
      workspaceUri: string;
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
      sessionCount: number;
      subagentCount: number;
      requestCount: number;
      lastActiveMs: number;
    }
  >();
  const toolCounts = new Map<string, number>();

  // Per-session raw stats (before parent-child rollup)
  const rawSessionStats = new Map<
    string,
    {
      meta: ConversationMeta;
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
      requestCount: number;
      toolCallCount: number;
      errorCount: number;
      modelCounts: Map<string, number>;
      lastActiveMs: number;
    }
  >();

  for (const { meta, transcript, events } of filteredByConversation.values()) {
    const isSubagent = Boolean(meta.parentConversationId) || meta.nestingDepth > 0;
    if (isSubagent) {
      subagentSessions += 1;
    } else {
      topLevelSessions += 1;
    }
    if (meta.isRunning) {
      activeSessions += 1;
    }

    userPromptCount += transcript.userInputCount;

    let sessInput = 0;
    let sessCache = 0;
    let sessOutput = 0;
    let sessCost = 0;
    let sessTools = 0;
    let sessErrors = 0;
    let sessLastActiveMs = transcript.lastTimestampMs ?? 0;
    const sessModelCounts = new Map<string, number>();

    for (const ev of events) {
      const { rate } = resolveModelRate(ev.model, params.preferences);
      const evCost = estimateCostUsd(ev.inputTokens, ev.cacheReadTokens, ev.outputTokens, rate);

      totalInput += ev.inputTokens;
      totalCacheRead += ev.cacheReadTokens;
      totalOutput += ev.outputTokens;
      totalCostUsd += evCost;
      requestCount += 1;

      sessInput += ev.inputTokens;
      sessCache += ev.cacheReadTokens;
      sessOutput += ev.outputTokens;
      sessCost += evCost;
      if (ev.timestampMs > sessLastActiveMs) {
        sessLastActiveMs = ev.timestampMs;
      }
      sessModelCounts.set(ev.model, (sessModelCounts.get(ev.model) ?? 0) + 1);

      if (ev.status === "ERROR" || ev.errorMessage) {
        errorCount += 1;
        sessErrors += 1;
      }

      for (const toolName of ev.toolNames) {
        toolCallCount += 1;
        sessTools += 1;
        toolCounts.set(toolName, (toolCounts.get(toolName) ?? 0) + 1);
      }

      // Timeline bucket
      const { key, label } = getBucketKeyAndLabel(ev.timestampMs, params.range);
      const bucket = timelineMap.get(key) ?? {
        key,
        label,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        requestCount: 0,
        estimatedCostUsd: 0,
      };
      bucket.inputTokens += ev.inputTokens;
      bucket.cacheReadTokens += ev.cacheReadTokens;
      bucket.outputTokens += ev.outputTokens;
      bucket.requestCount += 1;
      bucket.estimatedCostUsd = roundCost(bucket.estimatedCostUsd + evCost);
      timelineMap.set(key, bucket);

      // Model breakdown
      const modelAgg = modelMap.get(ev.model) ?? {
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        requestCount: 0,
        estimatedCostUsd: 0,
      };
      modelAgg.inputTokens += ev.inputTokens;
      modelAgg.cacheReadTokens += ev.cacheReadTokens;
      modelAgg.outputTokens += ev.outputTokens;
      modelAgg.requestCount += 1;
      modelAgg.estimatedCostUsd = roundCost(modelAgg.estimatedCostUsd + evCost);
      modelMap.set(ev.model, modelAgg);
    }

    rawSessionStats.set(meta.conversationId, {
      meta,
      inputTokens: sessInput,
      cacheReadTokens: sessCache,
      outputTokens: sessOutput,
      estimatedCostUsd: roundCost(sessCost),
      requestCount: events.length,
      toolCallCount: sessTools,
      errorCount: sessErrors,
      modelCounts: sessModelCounts,
      lastActiveMs: sessLastActiveMs,
    });

    // Project aggregation
    const projKey = meta.workspaceName || "No Workspace";
    const proj = projectMap.get(projKey) ?? {
      workspaceName: projKey,
      workspaceUri: meta.workspaceUris[0] ?? "",
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      sessionCount: 0,
      subagentCount: 0,
      requestCount: 0,
      lastActiveMs: 0,
    };
    proj.inputTokens += sessInput;
    proj.cacheReadTokens += sessCache;
    proj.outputTokens += sessOutput;
    proj.estimatedCostUsd = roundCost(proj.estimatedCostUsd + sessCost);
    proj.requestCount += events.length;
    if (isSubagent) {
      proj.subagentCount += 1;
    } else {
      proj.sessionCount += 1;
    }
    if (sessLastActiveMs > proj.lastActiveMs) {
      proj.lastActiveMs = sessLastActiveMs;
    }
    projectMap.set(projKey, proj);
  }

  const totalTokens = totalInput + totalCacheRead + totalOutput;
  const overview: OverviewMetrics = {
    inputTokens: totalInput,
    cacheReadTokens: totalCacheRead,
    outputTokens: totalOutput,
    totalTokens,
    cacheHitRate: computeCacheHitRate(totalInput, totalCacheRead),
    estimatedCostUsd: roundCost(totalCostUsd),
    requestCount,
    userPromptCount,
    totalSessions: filteredByConversation.size,
    topLevelSessions,
    subagentSessions,
    activeSessions,
    toolCallCount,
    errorCount,
    errorRate: requestCount > 0 ? Math.round((errorCount / requestCount) * 1000) / 10 : 0,
  };

  // Sort timeline chronologically
  const timeline = Array.from(timelineMap.values()).sort((a, b) => a.key.localeCompare(b.key));

  // Build models array
  const models: ModelMetrics[] = Array.from(modelMap.entries())
    .map(([modelId, agg]) => {
      const mTotal = agg.inputTokens + agg.cacheReadTokens + agg.outputTokens;
      const { rate, isCustom } = resolveModelRate(modelId, params.preferences);
      return {
        modelId,
        displayName: formatModelDisplayName(modelId),
        inputTokens: agg.inputTokens,
        cacheReadTokens: agg.cacheReadTokens,
        outputTokens: agg.outputTokens,
        totalTokens: mTotal,
        cacheHitRate: computeCacheHitRate(agg.inputTokens, agg.cacheReadTokens),
        estimatedCostUsd: agg.estimatedCostUsd,
        requestCount: agg.requestCount,
        sharePercent: totalTokens > 0 ? Math.round((mTotal / totalTokens) * 1000) / 10 : 0,
        rate,
        isCustomRate: isCustom,
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens);

  // Build projects array
  const projects: ProjectMetrics[] = Array.from(projectMap.values())
    .map((proj) => {
      const pTotal = proj.inputTokens + proj.cacheReadTokens + proj.outputTokens;
      return {
        workspaceName: proj.workspaceName,
        workspaceUri: proj.workspaceUri,
        inputTokens: proj.inputTokens,
        cacheReadTokens: proj.cacheReadTokens,
        outputTokens: proj.outputTokens,
        totalTokens: pTotal,
        cacheHitRate: computeCacheHitRate(proj.inputTokens, proj.cacheReadTokens),
        estimatedCostUsd: proj.estimatedCostUsd,
        sessionCount: proj.sessionCount,
        subagentCount: proj.subagentCount,
        requestCount: proj.requestCount,
        lastActiveAt: proj.lastActiveMs > 0 ? new Date(proj.lastActiveMs).toISOString() : null,
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens);

  // Roll up subagent children into parent conversations where parent is present
  const childrenByParent = new Map<string, SessionChildSummary[]>();
  const rolledIntoParent = new Set<string>();

  for (const raw of rawSessionStats.values()) {
    const parentId = raw.meta.parentConversationId;
    if (parentId && rawSessionStats.has(parentId)) {
      rolledIntoParent.add(raw.meta.conversationId);
      const list = childrenByParent.get(parentId) ?? [];
      list.push({
        conversationId: raw.meta.conversationId,
        title: raw.meta.title,
        inputTokens: raw.inputTokens,
        cacheReadTokens: raw.cacheReadTokens,
        outputTokens: raw.outputTokens,
        totalTokens: raw.inputTokens + raw.cacheReadTokens + raw.outputTokens,
        cacheHitRate: computeCacheHitRate(raw.inputTokens, raw.cacheReadTokens),
        estimatedCostUsd: raw.estimatedCostUsd,
        requestCount: raw.requestCount,
        toolCallCount: raw.toolCallCount,
        isRunning: raw.meta.isRunning,
        lastActiveAt: raw.lastActiveMs > 0 ? new Date(raw.lastActiveMs).toISOString() : null,
      });
      childrenByParent.set(parentId, list);
    }
  }

  const sessions: SessionSummary[] = [];
  for (const raw of rawSessionStats.values()) {
    if (rolledIntoParent.has(raw.meta.conversationId)) continue;
    const children = (childrenByParent.get(raw.meta.conversationId) ?? []).sort(
      (a, b) => b.totalTokens - a.totalTokens,
    );
    const ownTotal = raw.inputTokens + raw.cacheReadTokens + raw.outputTokens;
    const childTotal = children.reduce((sum, c) => sum + c.totalTokens, 0);
    const childCost = children.reduce((sum, c) => sum + c.estimatedCostUsd, 0);
    let primaryModel = "unknown";
    let primaryModelCount = -1;
    for (const [m, count] of raw.modelCounts.entries()) {
      if (count > primaryModelCount) {
        primaryModel = m;
        primaryModelCount = count;
      }
    }

    sessions.push({
      conversationId: raw.meta.conversationId,
      title: raw.meta.title,
      workspaceName: raw.meta.workspaceName,
      workspaceUri: raw.meta.workspaceUris[0] ?? "",
      projectId: raw.meta.projectId,
      status: raw.meta.status,
      isRunning: raw.meta.isRunning || children.some((c) => c.isRunning),
      inputTokens: raw.inputTokens,
      cacheReadTokens: raw.cacheReadTokens,
      outputTokens: raw.outputTokens,
      totalTokens: ownTotal,
      cacheHitRate: computeCacheHitRate(raw.inputTokens, raw.cacheReadTokens),
      estimatedCostUsd: raw.estimatedCostUsd,
      requestCount: raw.requestCount,
      toolCallCount: raw.toolCallCount,
      errorCount: raw.errorCount,
      primaryModel: formatModelDisplayName(primaryModel),
      lastActiveAt: raw.lastActiveMs > 0 ? new Date(raw.lastActiveMs).toISOString() : null,
      subagentCount: children.length,
      rolledUpTokens: ownTotal + childTotal,
      rolledUpCostUsd: roundCost(raw.estimatedCostUsd + childCost),
      children,
    });
  }

  sessions.sort((a, b) => {
    if (a.isRunning !== b.isRunning) return a.isRunning ? -1 : 1;
    return b.rolledUpTokens - a.rolledUpTokens;
  });

  // Build top tools ranking
  const tools: ToolMetrics[] = Array.from(toolCounts.entries())
    .map(([name, callCount]) => ({
      name,
      callCount,
      sharePercent: toolCallCount > 0 ? Math.round((callCount / toolCallCount) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.callCount - a.callCount);

  return {
    generatedAt: new Date(nowMs).toISOString(),
    range: params.range,
    workspaceFilter,
    availableWorkspaces: Array.from(availableWorkspacesSet).sort(),
    dataSourceHealth: {
      antigravityDir: params.antigravityDir,
      transcriptCount: params.transcripts.length,
      sqliteAvailable: params.sqliteAvailable,
    },
    overview,
    timeline,
    models,
    projects,
    sessions,
    tools,
    preferences: params.preferences,
  };
}

/**
 * Builds detailed per-turn breakdown for a single conversation ID.
 */
export function buildSessionDetail(params: {
  conversationId: string;
  transcripts: ParsedTranscript[];
  conversations: Map<string, ConversationMeta>;
  preferences: MonitorPreferences;
}): SessionDetailPayload | null {
  const transcript = params.transcripts.find((t) => t.conversationId === params.conversationId);
  if (!transcript) return null;

  const meta = params.conversations.get(params.conversationId) ?? fallbackMeta(params.conversationId);
  const fullDashboard = aggregateDashboard({
    transcripts: params.transcripts,
    conversations: params.conversations,
    sqliteAvailable: true,
    antigravityDir: "",
    preferences: params.preferences,
    range: "all",
  });

  let session = fullDashboard.sessions.find((s) => s.conversationId === params.conversationId);
  if (!session) {
    // Conversation may be a child subagent rolled into a parent
    let inputTokens = 0;
    let cacheReadTokens = 0;
    let outputTokens = 0;
    let cost = 0;
    let toolCalls = 0;
    let errCount = 0;
    for (const ev of transcript.plannerEvents) {
      const { rate } = resolveModelRate(ev.model, params.preferences);
      inputTokens += ev.inputTokens;
      cacheReadTokens += ev.cacheReadTokens;
      outputTokens += ev.outputTokens;
      cost += estimateCostUsd(ev.inputTokens, ev.cacheReadTokens, ev.outputTokens, rate);
      toolCalls += ev.toolNames.length;
      if (ev.status === "ERROR" || ev.errorMessage) errCount += 1;
    }
    const total = inputTokens + cacheReadTokens + outputTokens;
    session = {
      conversationId: meta.conversationId,
      title: meta.title,
      workspaceName: meta.workspaceName,
      workspaceUri: meta.workspaceUris[0] ?? "",
      projectId: meta.projectId,
      status: meta.status,
      isRunning: meta.isRunning,
      inputTokens,
      cacheReadTokens,
      outputTokens,
      totalTokens: total,
      cacheHitRate: computeCacheHitRate(inputTokens, cacheReadTokens),
      estimatedCostUsd: roundCost(cost),
      requestCount: transcript.plannerEvents.length,
      toolCallCount: toolCalls,
      errorCount: errCount,
      primaryModel: formatModelDisplayName(transcript.plannerEvents[0]?.model ?? "unknown"),
      lastActiveAt:
        transcript.lastTimestampMs !== null
          ? new Date(transcript.lastTimestampMs).toISOString()
          : null,
      subagentCount: 0,
      rolledUpTokens: total,
      rolledUpCostUsd: roundCost(cost),
      children: [],
    };
  }

  const toolCounts = new Map<string, number>();
  const modelTotals = new Map<
    string,
    { input: number; cache: number; output: number; count: number; cost: number }
  >();
  const errors: Array<{ stepIndex: number; createdAt: string; message: string }> = [];

  const turns = transcript.plannerEvents.map((ev) => {
    const { rate } = resolveModelRate(ev.model, params.preferences);
    const evCost = estimateCostUsd(ev.inputTokens, ev.cacheReadTokens, ev.outputTokens, rate);

    const m = modelTotals.get(ev.model) ?? { input: 0, cache: 0, output: 0, count: 0, cost: 0 };
    m.input += ev.inputTokens;
    m.cache += ev.cacheReadTokens;
    m.output += ev.outputTokens;
    m.count += 1;
    m.cost = roundCost(m.cost + evCost);
    modelTotals.set(ev.model, m);

    for (const t of ev.toolNames) {
      toolCounts.set(t, (toolCounts.get(t) ?? 0) + 1);
    }
    if (ev.status === "ERROR" || ev.errorMessage) {
      errors.push({
        stepIndex: ev.stepIndex,
        createdAt: ev.createdAt,
        message: ev.errorMessage ?? "Planner step ended with ERROR status",
      });
    }

    return {
      stepIndex: ev.stepIndex,
      createdAt: ev.createdAt,
      model: ev.model,
      displayModel: formatModelDisplayName(ev.model),
      inputTokens: ev.inputTokens,
      cacheReadTokens: ev.cacheReadTokens,
      outputTokens: ev.outputTokens,
      status: ev.status,
      toolNames: ev.toolNames,
      errorMessage: ev.errorMessage,
    };
  });

  const totalToolCalls = Array.from(toolCounts.values()).reduce((a, b) => a + b, 0);
  const toolBreakdown: ToolMetrics[] = Array.from(toolCounts.entries())
    .map(([name, callCount]) => ({
      name,
      callCount,
      sharePercent: totalToolCalls > 0 ? Math.round((callCount / totalToolCalls) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.callCount - a.callCount);

  const sessionTotalTokens = Math.max(1, session.totalTokens);
  const modelBreakdown: ModelMetrics[] = Array.from(modelTotals.entries())
    .map(([modelId, agg]) => {
      const mTotal = agg.input + agg.cache + agg.output;
      const { rate, isCustom } = resolveModelRate(modelId, params.preferences);
      return {
        modelId,
        displayName: formatModelDisplayName(modelId),
        inputTokens: agg.input,
        cacheReadTokens: agg.cache,
        outputTokens: agg.output,
        totalTokens: mTotal,
        cacheHitRate: computeCacheHitRate(agg.input, agg.cache),
        estimatedCostUsd: agg.cost,
        requestCount: agg.count,
        sharePercent: Math.round((mTotal / sessionTotalTokens) * 1000) / 10,
        rate,
        isCustomRate: isCustom,
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens);

  return {
    session,
    turns,
    toolBreakdown,
    modelBreakdown,
    errors,
  };
}

/**
 * Formats a compact, readable number string (e.g. 1.25M, 42.3K).
 */
export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

/**
 * Generates a concise English text summary for model consumption in CallToolResult.content.
 */
export function formatDashboardSummaryText(payload: DashboardPayload): string {
  const { overview, models, projects, range, workspaceFilter } = payload;
  const scope = workspaceFilter ? `workspace "${workspaceFilter}"` : "all workspaces";
  const topModel = models[0]
    ? `${models[0].displayName} (${models[0].sharePercent}%)`
    : "None";
  const topProject = projects[0]
    ? `${projects[0].workspaceName} (${formatCompactNumber(projects[0].totalTokens)} tokens)`
    : "None";

  const lines = [
    `Antigravity Desktop Usage Summary (${range}, ${scope}):`,
    `- Total tokens: ${formatCompactNumber(overview.totalTokens)} (uncached input: ${formatCompactNumber(overview.inputTokens)}, cache read: ${formatCompactNumber(overview.cacheReadTokens)}, output: ${formatCompactNumber(overview.outputTokens)})`,
    `- Cache hit rate: ${overview.cacheHitRate}%`,
    `- Sessions: ${overview.totalSessions} total (${overview.topLevelSessions} top-level, ${overview.subagentSessions} subagents, ${overview.activeSessions} running)`,
    `- Activity: ${overview.requestCount} model turns, ${overview.toolCallCount} tool calls, ${overview.errorCount} errors (${overview.errorRate}%)`,
    `- Top model: ${topModel}`,
    `- Top workspace: ${topProject}`,
  ];

  if (payload.preferences.showEstimatedCost) {
    lines.push(`- Estimated cost (configurable rates): $${overview.estimatedCostUsd.toFixed(2)}`);
  }

  return lines.join("\n");
}
