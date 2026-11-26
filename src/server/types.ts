/**
 * Shared TypeScript contracts between the MCP server and the MCP App UI.
 */

export type TimeRange = "24h" | "7d" | "30d" | "all";

export type DashboardView = "overview" | "models" | "sessions" | "tools" | "storage";

export interface ModelRate {
  /** USD per 1M uncached input tokens */
  inputPerMillion: number;
  /** USD per 1M cache-read tokens */
  cacheReadPerMillion: number;
  /** USD per 1M output tokens */
  outputPerMillion: number;
}

export interface MonitorPreferences {
  defaultRange: TimeRange;
  showEstimatedCost: boolean;
  autoRefreshSeconds: 0 | 10 | 30;
  dailyTokenBudget: number | null;
  weeklyTokenBudget: number | null;
  customModelRates: Record<string, ModelRate>;
}

export interface PlannerEvent {
  conversationId: string;
  stepIndex: number;
  createdAt: string;
  timestampMs: number;
  model: string;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  status: string;
  hasThinking: boolean;
  toolNames: string[];
  errorMessage?: string;
}

export interface ParsedTranscript {
  conversationId: string;
  filePath: string;
  mtimeMs: number;
  sizeBytes: number;
  plannerEvents: PlannerEvent[];
  userInputCount: number;
  checkpointCount: number;
  errorEventCount: number;
  firstTimestampMs: number | null;
  lastTimestampMs: number | null;
}

export interface ConversationMeta {
  conversationId: string;
  title: string;
  stepCount: number;
  lastModifiedTime: string;
  workspaceUris: string[];
  workspaceName: string;
  status: string;
  isRunning: boolean;
  projectId: string;
  parentConversationId: string;
  nestingDepth: number;
  killed: boolean;
}

export interface TokenTotals {
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  totalTokens: number;
  /** Percentage in [0, 100]: cacheReadTokens / (inputTokens + cacheReadTokens) * 100 */
  cacheHitRate: number;
  estimatedCostUsd: number;
}

export interface OverviewMetrics extends TokenTotals {
  requestCount: number;
  userPromptCount: number;
  totalSessions: number;
  topLevelSessions: number;
  subagentSessions: number;
  activeSessions: number;
  toolCallCount: number;
  errorCount: number;
  errorRate: number;
}

export interface TimeBucket {
  key: string;
  label: string;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  requestCount: number;
  estimatedCostUsd: number;
}

export interface ModelMetrics extends TokenTotals {
  modelId: string;
  displayName: string;
  requestCount: number;
  sharePercent: number;
  rate: ModelRate;
  isCustomRate: boolean;
}

export interface ProjectMetrics extends TokenTotals {
  workspaceName: string;
  workspaceUri: string;
  sessionCount: number;
  subagentCount: number;
  requestCount: number;
  lastActiveAt: string | null;
}

export interface SessionChildSummary extends TokenTotals {
  conversationId: string;
  title: string;
  requestCount: number;
  toolCallCount: number;
  isRunning: boolean;
  lastActiveAt: string | null;
}

export interface SessionSummary extends TokenTotals {
  conversationId: string;
  title: string;
  workspaceName: string;
  workspaceUri: string;
  projectId: string;
  status: string;
  isRunning: boolean;
  requestCount: number;
  toolCallCount: number;
  errorCount: number;
  primaryModel: string;
  lastActiveAt: string | null;
  subagentCount: number;
  /** Combined totals including direct subagent children */
  rolledUpTokens: number;
  rolledUpCostUsd: number;
  children: SessionChildSummary[];
}

export interface ToolMetrics {
  name: string;
  callCount: number;
  sharePercent: number;
}

export interface StorageCategory {
  name: string;
  label: string;
  bytes: number;
  fileCount: number;
  sharePercent: number;
}

export interface StorageStats {
  antigravityDir: string;
  totalBytes: number;
  categories: StorageCategory[];
  scannedAt: string;
}

export interface DashboardPayload {
  generatedAt: string;
  range: TimeRange;
  workspaceFilter: string | null;
  availableWorkspaces: string[];
  dataSourceHealth: {
    antigravityDir: string;
    transcriptCount: number;
    sqliteAvailable: boolean;
  };
  overview: OverviewMetrics;
  timeline: TimeBucket[];
  models: ModelMetrics[];
  projects: ProjectMetrics[];
  sessions: SessionSummary[];
  tools: ToolMetrics[];
  preferences: MonitorPreferences;
}

export interface SessionTurnPoint {
  stepIndex: number;
  createdAt: string;
  model: string;
  displayModel: string;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  status: string;
  toolNames: string[];
  errorMessage?: string;
}

export interface SessionDetailPayload {
  session: SessionSummary;
  turns: SessionTurnPoint[];
  toolBreakdown: ToolMetrics[];
  modelBreakdown: ModelMetrics[];
  errors: Array<{ stepIndex: number; createdAt: string; message: string }>;
}
