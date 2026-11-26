import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  ConversationMeta,
  ParsedTranscript,
  PlannerEvent,
  StorageCategory,
  StorageStats,
} from "./types.js";

/**
 * Resolves the local Antigravity Desktop data directory.
 */
export function resolveAntigravityDir(override?: string): string {
  if (override && override.trim()) {
    return path.resolve(override.trim());
  }
  if (process.env.ANTIGRAVITY_DATA_DIR && process.env.ANTIGRAVITY_DATA_DIR.trim()) {
    return path.resolve(process.env.ANTIGRAVITY_DATA_DIR.trim());
  }
  return path.join(os.homedir(), ".gemini", "antigravity");
}

function parseWorkspaceName(workspaceUris: string[]): string {
  if (!workspaceUris.length) {
    return "No Workspace";
  }
  const first = workspaceUris[0];
  try {
    const cleaned = first.startsWith("file://") ? decodeURIComponent(new URL(first).pathname) : first;
    const base = path.basename(cleaned.replace(/\/+$/, ""));
    return base || cleaned;
  } catch {
    return first;
  }
}

function parseWorkspaceUrisJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    // Ignore malformed JSON
  }
  return [];
}

/**
 * Parses a single Antigravity transcript.jsonl file into structured planner events.
 */
export function parseTranscriptFile(
  conversationId: string,
  filePath: string,
  stat: { mtimeMs: number; size: number },
): ParsedTranscript {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split("\n");
  const plannerEvents: PlannerEvent[] = [];
  let userInputCount = 0;
  let checkpointCount = 0;
  let errorEventCount = 0;
  let firstTimestampMs: number | null = null;
  let lastTimestampMs: number | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      continue;
    }

    const createdAt = typeof obj.created_at === "string" ? obj.created_at : "";
    const timestampMs = createdAt ? Date.parse(createdAt) : Number.NaN;
    if (Number.isFinite(timestampMs)) {
      if (firstTimestampMs === null || timestampMs < firstTimestampMs) {
        firstTimestampMs = timestampMs;
      }
      if (lastTimestampMs === null || timestampMs > lastTimestampMs) {
        lastTimestampMs = timestampMs;
      }
    }

    const type = typeof obj.type === "string" ? obj.type : "";
    const status = typeof obj.status === "string" ? obj.status : "";

    if (type === "USER_INPUT") {
      userInputCount += 1;
    } else if (type === "CHECKPOINT") {
      checkpointCount += 1;
    } else if (type === "ERROR_MESSAGE" || status === "ERROR") {
      errorEventCount += 1;
    }

    if (type === "PLANNER_RESPONSE") {
      const toolCallsRaw = Array.isArray(obj.tool_calls) ? obj.tool_calls : [];
      const toolNames: string[] = [];
      for (const tc of toolCallsRaw) {
        if (tc && typeof tc === "object" && typeof (tc as Record<string, unknown>).name === "string") {
          toolNames.push((tc as Record<string, unknown>).name as string);
        }
      }

      const errorText =
        typeof obj.error === "string"
          ? obj.error
          : obj.error && typeof obj.error === "object"
            ? JSON.stringify(obj.error)
            : undefined;

      plannerEvents.push({
        conversationId,
        stepIndex: typeof obj.step_index === "number" ? obj.step_index : plannerEvents.length,
        createdAt,
        timestampMs: Number.isFinite(timestampMs) ? timestampMs : stat.mtimeMs,
        model: typeof obj.model === "string" && obj.model.trim() ? obj.model.trim() : "unknown",
        inputTokens: Math.max(0, Number(obj.input_tokens) || 0),
        cacheReadTokens: Math.max(0, Number(obj.cache_read_tokens) || 0),
        outputTokens: Math.max(0, Number(obj.output_tokens) || 0),
        status: status || "DONE",
        hasThinking: typeof obj.thinking === "string" && obj.thinking.length > 0,
        toolNames,
        errorMessage: errorText,
      });
    }
  }

  return {
    conversationId,
    filePath,
    mtimeMs: stat.mtimeMs,
    sizeBytes: stat.size,
    plannerEvents,
    userInputCount,
    checkpointCount,
    errorEventCount,
    firstTimestampMs,
    lastTimestampMs,
  };
}

/**
 * Incrementally collects local Antigravity usage transcripts, conversation
 * metadata (read-only SQLite), and local storage stats.
 */
export class AntigravityDataCollector {
  private readonly antigravityDir: string;
  private readonly transcriptCache = new Map<string, ParsedTranscript>();

  constructor(antigravityDir?: string) {
    this.antigravityDir = resolveAntigravityDir(antigravityDir);
  }

  getAntigravityDir(): string {
    return this.antigravityDir;
  }

  /**
   * Scans `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl`
   * using an in-memory (mtimeMs, size) cache so unchanged files are not re-parsed.
   */
  collectTranscripts(): ParsedTranscript[] {
    const brainDir = path.join(this.antigravityDir, "brain");
    if (!fs.existsSync(brainDir)) {
      this.transcriptCache.clear();
      return [];
    }

    const entries = fs.readdirSync(brainDir, { withFileTypes: true });
    const seenIds = new Set<string>();
    const results: ParsedTranscript[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const conversationId = entry.name;
      const transcriptPath = path.join(
        brainDir,
        conversationId,
        ".system_generated",
        "logs",
        "transcript.jsonl",
      );

      let stat: fs.Stats;
      try {
        stat = fs.statSync(transcriptPath);
      } catch {
        continue;
      }

      seenIds.add(conversationId);
      const cached = this.transcriptCache.get(conversationId);
      if (cached && cached.mtimeMs === stat.mtimeMs && cached.sizeBytes === stat.size) {
        results.push(cached);
        continue;
      }

      try {
        const parsed = parseTranscriptFile(conversationId, transcriptPath, {
          mtimeMs: stat.mtimeMs,
          size: stat.size,
        });
        this.transcriptCache.set(conversationId, parsed);
        results.push(parsed);
      } catch {
        // Skip unreadable files gracefully
      }
    }

    for (const cachedId of this.transcriptCache.keys()) {
      if (!seenIds.has(cachedId)) {
        this.transcriptCache.delete(cachedId);
      }
    }

    return results;
  }

  /**
   * Reads conversation metadata from `conversation_summaries.db` in read-only mode.
   * Gracefully falls back to an empty map if the DB is absent or locked.
   */
  collectConversationMetadata(): {
    sqliteAvailable: boolean;
    conversations: Map<string, ConversationMeta>;
  } {
    const dbPath = path.join(this.antigravityDir, "conversation_summaries.db");
    const conversations = new Map<string, ConversationMeta>();
    if (!fs.existsSync(dbPath)) {
      return { sqliteAvailable: false, conversations };
    }

    let db: DatabaseSync | null = null;
    try {
      db = new DatabaseSync(dbPath, { readOnly: true });
      const stmt = db.prepare(`
        SELECT
          conversation_id,
          title,
          step_count,
          last_modified_time,
          workspace_uris,
          status,
          project_id,
          parent_conversation_id,
          nesting_depth,
          not_fully_idle,
          killed
        FROM conversation_summaries
      `);
      const rows = stmt.all() as Array<Record<string, unknown>>;
      for (const row of rows) {
        const conversationId = String(row.conversation_id ?? "");
        if (!conversationId) continue;
        const workspaceUris = parseWorkspaceUrisJson(
          typeof row.workspace_uris === "string" ? row.workspace_uris : "",
        );
        const status = String(row.status ?? "");
        const isRunning =
          status.includes("RUNNING") || Number(row.not_fully_idle ?? 0) === 1;
        conversations.set(conversationId, {
          conversationId,
          title: String(row.title ?? "").trim() || `Session ${conversationId.slice(0, 8)}`,
          stepCount: Number(row.step_count ?? 0),
          lastModifiedTime: String(row.last_modified_time ?? ""),
          workspaceUris,
          workspaceName: parseWorkspaceName(workspaceUris),
          status,
          isRunning,
          projectId: String(row.project_id ?? ""),
          parentConversationId: String(row.parent_conversation_id ?? ""),
          nestingDepth: Number(row.nesting_depth ?? 0),
          killed: Number(row.killed ?? 0) === 1,
        });
      }
      return { sqliteAvailable: true, conversations };
    } catch {
      return { sqliteAvailable: false, conversations };
    } finally {
      if (db) {
        try {
          db.close();
        } catch {
          // Ignore close errors
        }
      }
    }
  }

  /**
   * Computes local disk usage across the top-level directories and DB files
   * inside `~/.gemini/antigravity`.
   */
  collectStorageStats(): StorageStats {
    const dirStats = (targetPath: string): { bytes: number; fileCount: number } => {
      let bytes = 0;
      let fileCount = 0;
      const walk = (current: string) => {
        let entries: fs.Dirent[];
        try {
          entries = fs.readdirSync(current, { withFileTypes: true });
        } catch {
          return;
        }
        for (const entry of entries) {
          const full = path.join(current, entry.name);
          if (entry.isSymbolicLink()) continue;
          if (entry.isDirectory()) {
            walk(full);
          } else if (entry.isFile()) {
            try {
              const st = fs.statSync(full);
              bytes += st.size;
              fileCount += 1;
            } catch {
              // Ignore vanished temp files
            }
          }
        }
      };

      try {
        const st = fs.lstatSync(targetPath);
        if (st.isSymbolicLink()) return { bytes: 0, fileCount: 0 };
        if (st.isFile()) return { bytes: st.size, fileCount: 1 };
        if (st.isDirectory()) walk(targetPath);
      } catch {
        return { bytes: 0, fileCount: 0 };
      }
      return { bytes, fileCount };
    };

    const rawBuckets = new Map<string, { label: string; bytes: number; fileCount: number }>();
    const addToBucket = (key: string, label: string, bytes: number, fileCount: number) => {
      const prev = rawBuckets.get(key) ?? { label, bytes: 0, fileCount: 0 };
      prev.bytes += bytes;
      prev.fileCount += fileCount;
      rawBuckets.set(key, prev);
    };

    const namedDirs: Record<string, string> = {
      brain: "Transcripts & Artifacts (brain)",
      conversations: "Conversation State (conversations)",
      cache: "Local Cache (cache)",
      log: "Application Logs (log)",
      plugin_data: "Plugin Data (plugin_data)",
    };

    if (fs.existsSync(this.antigravityDir)) {
      const topEntries = fs.readdirSync(this.antigravityDir, { withFileTypes: true });
      for (const entry of topEntries) {
        const full = path.join(this.antigravityDir, entry.name);
        const { bytes, fileCount } = dirStats(full);
        if (bytes === 0 && fileCount === 0) continue;

        if (entry.name in namedDirs) {
          addToBucket(entry.name, namedDirs[entry.name], bytes, fileCount);
        } else if (entry.name.startsWith("conversation_summaries.db")) {
          addToBucket("sqlite_db", "Summary Index (SQLite DB)", bytes, fileCount);
        } else {
          addToBucket("other", "Other Local Files", bytes, fileCount);
        }
      }
    }

    const totalBytes = Array.from(rawBuckets.values()).reduce((sum, item) => sum + item.bytes, 0);
    const categories: StorageCategory[] = Array.from(rawBuckets.entries())
      .map(([name, item]) => ({
        name,
        label: item.label,
        bytes: item.bytes,
        fileCount: item.fileCount,
        sharePercent: totalBytes > 0 ? Math.round((item.bytes / totalBytes) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.bytes - a.bytes);

    return {
      antigravityDir: this.antigravityDir,
      totalBytes,
      categories,
      scannedAt: new Date().toISOString(),
    };
  }
}
