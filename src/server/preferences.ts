import fs from "node:fs";
import path from "node:path";
import type { ModelRate, MonitorPreferences } from "./types.js";

/**
 * Default approximate per-1M-token USD pricing table used only when the user
 * enables estimated cost display. Users can override any model's rates in
 * preferences.json via the Settings drawer.
 */
const DEFAULT_RATE_RULES: Array<{ pattern: RegExp; rate: ModelRate }> = [
  {
    pattern: /claude.*opus/i,
    rate: { inputPerMillion: 15.0, cacheReadPerMillion: 1.5, outputPerMillion: 75.0 },
  },
  {
    pattern: /claude.*sonnet/i,
    rate: { inputPerMillion: 3.0, cacheReadPerMillion: 0.3, outputPerMillion: 15.0 },
  },
  {
    pattern: /claude.*haiku/i,
    rate: { inputPerMillion: 0.8, cacheReadPerMillion: 0.08, outputPerMillion: 4.0 },
  },
  {
    pattern: /flash[-_]?lite/i,
    rate: { inputPerMillion: 0.1, cacheReadPerMillion: 0.025, outputPerMillion: 0.4 },
  },
  {
    pattern: /flash/i,
    rate: { inputPerMillion: 0.3, cacheReadPerMillion: 0.075, outputPerMillion: 2.5 },
  },
  {
    pattern: /gemini.*(pro|neon|hydrogen|ultra)/i,
    rate: { inputPerMillion: 1.25, cacheReadPerMillion: 0.31, outputPerMillion: 10.0 },
  },
];

const FALLBACK_MODEL_RATE: ModelRate = {
  inputPerMillion: 1.25,
  cacheReadPerMillion: 0.31,
  outputPerMillion: 10.0,
};

export const DEFAULT_PREFERENCES: MonitorPreferences = {
  defaultRange: "7d",
  showEstimatedCost: true,
  autoRefreshSeconds: 0,
  dailyTokenBudget: null,
  weeklyTokenBudget: null,
  customModelRates: {},
};

/**
 * Converts a raw model identifier into a readable display label.
 */
export function formatModelDisplayName(modelId: string): string {
  if (!modelId || modelId === "unknown") {
    return "Unknown Model";
  }
  const normalized = modelId.replace(/-tiered-/gi, "-").replace(/_/g, "-");
  const parts = normalized.split("-").filter(Boolean);
  const effortTokens = new Set(["high", "medium", "low", "minimal"]);

  let effort: string | null = null;
  if (parts.length > 1 && effortTokens.has(parts[parts.length - 1].toLowerCase())) {
    effort = parts.pop()!;
  }

  const formattedParts: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    // Join consecutive numeric version segments like ["5", "5"] -> "5.5"
    if (/^\d+$/.test(part) && i + 1 < parts.length && /^\d+$/.test(parts[i + 1])) {
      formattedParts.push(`${part}.${parts[i + 1]}`);
      i += 1;
      continue;
    }
    formattedParts.push(part.charAt(0).toUpperCase() + part.slice(1).toLowerCase());
  }

  const base = formattedParts.join(" ");
  if (effort) {
    const capEffort = effort.charAt(0).toUpperCase() + effort.slice(1).toLowerCase();
    return `${base} (${capEffort})`;
  }
  return base;
}

/**
 * Resolves the USD rate per 1M tokens for a given model ID.
 */
export function resolveModelRate(
  modelId: string,
  preferences: MonitorPreferences,
): { rate: ModelRate; isCustom: boolean } {
  const custom = preferences.customModelRates[modelId];
  if (custom) {
    return { rate: custom, isCustom: true };
  }
  for (const rule of DEFAULT_RATE_RULES) {
    if (rule.pattern.test(modelId)) {
      return { rate: rule.rate, isCustom: false };
    }
  }
  return { rate: FALLBACK_MODEL_RATE, isCustom: false };
}

/**
 * Estimates USD cost for the given token counts using the supplied rate.
 */
export function estimateCostUsd(
  inputTokens: number,
  cacheReadTokens: number,
  outputTokens: number,
  rate: ModelRate,
): number {
  const cost =
    (inputTokens * rate.inputPerMillion +
      cacheReadTokens * rate.cacheReadPerMillion +
      outputTokens * rate.outputPerMillion) /
    1_000_000;
  return Math.round(cost * 10_000) / 10_000;
}

function getPreferencesPath(dataDir: string): string {
  return path.join(dataDir, "preferences.json");
}

function sanitizeRate(value: unknown): ModelRate | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as Record<string, unknown>;
  const input = Number(obj.inputPerMillion);
  const cache = Number(obj.cacheReadPerMillion);
  const output = Number(obj.outputPerMillion);
  if (
    !Number.isFinite(input) ||
    input < 0 ||
    !Number.isFinite(cache) ||
    cache < 0 ||
    !Number.isFinite(output) ||
    output < 0
  ) {
    return null;
  }
  return {
    inputPerMillion: input,
    cacheReadPerMillion: cache,
    outputPerMillion: output,
  };
}

/**
 * Loads persisted plugin preferences, returning safe defaults on missing or invalid files.
 */
export function loadPreferences(dataDir: string): MonitorPreferences {
  const filePath = getPreferencesPath(dataDir);
  if (!fs.existsSync(filePath)) {
    return { ...DEFAULT_PREFERENCES, customModelRates: {} };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<string, unknown>;
    const validRanges = new Set(["24h", "7d", "30d", "all"]);
    const validRefresh = new Set([0, 10, 30]);
    const customModelRates: Record<string, ModelRate> = {};
    if (raw.customModelRates && typeof raw.customModelRates === "object") {
      for (const [key, val] of Object.entries(raw.customModelRates as Record<string, unknown>)) {
        const sanitized = sanitizeRate(val);
        if (sanitized) {
          customModelRates[key] = sanitized;
        }
      }
    }
    const daily = raw.dailyTokenBudget === null ? null : Number(raw.dailyTokenBudget);
    const weekly = raw.weeklyTokenBudget === null ? null : Number(raw.weeklyTokenBudget);
    return {
      defaultRange: validRanges.has(String(raw.defaultRange))
        ? (raw.defaultRange as MonitorPreferences["defaultRange"])
        : DEFAULT_PREFERENCES.defaultRange,
      showEstimatedCost:
        typeof raw.showEstimatedCost === "boolean"
          ? raw.showEstimatedCost
          : DEFAULT_PREFERENCES.showEstimatedCost,
      autoRefreshSeconds: validRefresh.has(Number(raw.autoRefreshSeconds))
        ? (Number(raw.autoRefreshSeconds) as MonitorPreferences["autoRefreshSeconds"])
        : DEFAULT_PREFERENCES.autoRefreshSeconds,
      dailyTokenBudget: daily !== null && Number.isFinite(daily) && daily > 0 ? daily : null,
      weeklyTokenBudget: weekly !== null && Number.isFinite(weekly) && weekly > 0 ? weekly : null,
      customModelRates,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES, customModelRates: {} };
  }
}

/**
 * Atomically merges and persists preference updates to `${PLUGIN_DATA}/preferences.json`.
 */
export function savePreferences(
  dataDir: string,
  patch: Partial<MonitorPreferences>,
): MonitorPreferences {
  const current = loadPreferences(dataDir);
  const next: MonitorPreferences = {
    ...current,
    ...patch,
    customModelRates:
      patch.customModelRates !== undefined
        ? { ...patch.customModelRates }
        : { ...current.customModelRates },
  };
  fs.mkdirSync(dataDir, { recursive: true });
  const targetPath = getPreferencesPath(dataDir);
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, targetPath);
  return next;
}
