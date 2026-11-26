import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { aggregateDashboard, buildSessionDetail } from "../src/server/aggregator.js";
import { AntigravityDataCollector } from "../src/server/collector.js";
import {
  APP_MIME_TYPE,
  APP_RESOURCE_URI,
  createMonitorServer,
} from "../src/server/index.js";
import {
  DEFAULT_PREFERENCES,
  formatModelDisplayName,
  loadPreferences,
  savePreferences,
} from "../src/server/preferences.js";
import type { DashboardPayload, SessionDetailPayload, StorageStats } from "../src/server/types.js";

const tmpDirs: string[] = [];

function createFixtureAntigravityDir(): { root: string; dataDir: string; htmlPath: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ag-monitor-fixture-"));
  tmpDirs.push(root);

  const agDir = path.join(root, "antigravity");
  const dataDir = path.join(root, "plugin_data");
  const htmlPath = path.join(root, "app.html");
  fs.writeFileSync(htmlPath, "<!doctype html><html><body>Monitor Test</body></html>", "utf8");

  const parentId = "parent-conv-1111";
  const childId = "child-conv-2222";
  const nowIso = new Date().toISOString();

  const parentLogDir = path.join(agDir, "brain", parentId, ".system_generated", "logs");
  const childLogDir = path.join(agDir, "brain", childId, ".system_generated", "logs");
  fs.mkdirSync(parentLogDir, { recursive: true });
  fs.mkdirSync(childLogDir, { recursive: true });

  const parentLines = [
    JSON.stringify({
      step_index: 0,
      type: "USER_INPUT",
      status: "DONE",
      created_at: nowIso,
      content: "Build usage monitor",
    }),
    JSON.stringify({
      step_index: 1,
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: nowIso,
      model: "gemini-4-neon-high",
      input_tokens: 1000,
      cache_read_tokens: 9000,
      output_tokens: 500,
      thinking: "plan",
      tool_calls: [{ name: "read_file" }, { name: "edit_file" }],
    }),
    JSON.stringify({
      step_index: 2,
      type: "PLANNER_RESPONSE",
      status: "ERROR",
      created_at: nowIso,
      model: "claude-opus-5-5-high",
      input_tokens: 2000,
      cache_read_tokens: 8000,
      output_tokens: 200,
      error: "Simulated tool failure",
      tool_calls: [{ name: "run_command" }],
    }),
  ];
  fs.writeFileSync(path.join(parentLogDir, "transcript.jsonl"), `${parentLines.join("\n")}\n`, "utf8");

  const childLines = [
    JSON.stringify({
      step_index: 0,
      type: "PLANNER_RESPONSE",
      status: "DONE",
      created_at: nowIso,
      model: "gemini-4-hydrogen-tiered-high",
      input_tokens: 500,
      cache_read_tokens: 4500,
      output_tokens: 300,
      tool_calls: [{ name: "read_file" }],
    }),
  ];
  fs.writeFileSync(path.join(childLogDir, "transcript.jsonl"), `${childLines.join("\n")}\n`, "utf8");

  // Create read-only compatible SQLite fixture matching Antigravity schema.
  const dbPath = path.join(agDir, "conversation_summaries.db");
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE conversation_summaries (
      conversation_id text PRIMARY KEY,
      title text NOT NULL DEFAULT "",
      step_count integer NOT NULL DEFAULT 0,
      last_modified_time datetime NOT NULL,
      workspace_uris text NOT NULL,
      status text NOT NULL DEFAULT "",
      project_id text NOT NULL DEFAULT "",
      parent_conversation_id text NOT NULL DEFAULT "",
      nesting_depth integer NOT NULL DEFAULT 0,
      not_fully_idle numeric NOT NULL DEFAULT false,
      killed numeric NOT NULL DEFAULT false
    );
  `);
  const insert = db.prepare(`
    INSERT INTO conversation_summaries (
      conversation_id, title, step_count, last_modified_time, workspace_uris,
      status, project_id, parent_conversation_id, nesting_depth, not_fully_idle, killed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run(
    parentId,
    "Monitor Build Session",
    3,
    nowIso,
    JSON.stringify(["file:///Users/dev/code/antigravity_monitor_mcp"]),
    "CASCADE_RUN_STATUS_RUNNING",
    "proj-1",
    "",
    0,
    1,
    0,
  );
  insert.run(
    childId,
    "Research Subagent",
    1,
    nowIso,
    JSON.stringify(["file:///Users/dev/code/antigravity_monitor_mcp"]),
    "CASCADE_RUN_STATUS_IDLE",
    "proj-1",
    parentId,
    1,
    0,
    0,
  );
  db.close();

  return { root: agDir, dataDir, htmlPath };
}

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("preferences & formatting", () => {
  it("formats model display names cleanly", () => {
    expect(formatModelDisplayName("gemini-4-neon-high")).toBe("Gemini 4 Neon (High)");
    expect(formatModelDisplayName("claude-opus-5-5-high")).toBe("Claude Opus 5.5 (High)");
    expect(formatModelDisplayName("gemini-4-hydrogen-tiered-high")).toBe("Gemini 4 Hydrogen (High)");
  });

  it("persists and reloads preferences atomically", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ag-prefs-"));
    tmpDirs.push(dir);
    expect(loadPreferences(dir)).toEqual(DEFAULT_PREFERENCES);

    const saved = savePreferences(dir, {
      defaultRange: "30d",
      autoRefreshSeconds: 10,
      dailyTokenBudget: 5_000_000,
    });
    expect(saved.defaultRange).toBe("30d");
    expect(loadPreferences(dir).dailyTokenBudget).toBe(5_000_000);
  });
});

describe("collector & aggregator", () => {
  it("collects transcripts, reads SQLite metadata, and rolls up subagent tokens", () => {
    const { root } = createFixtureAntigravityDir();
    const collector = new AntigravityDataCollector(root);
    const transcripts = collector.collectTranscripts();
    const { sqliteAvailable, conversations } = collector.collectConversationMetadata();

    expect(sqliteAvailable).toBe(true);
    expect(transcripts).toHaveLength(2);
    expect(conversations.size).toBe(2);

    const dashboard = aggregateDashboard({
      transcripts,
      conversations,
      sqliteAvailable,
      antigravityDir: root,
      preferences: DEFAULT_PREFERENCES,
      range: "7d",
    });

    expect(dashboard.overview.inputTokens).toBe(3500);
    expect(dashboard.overview.cacheReadTokens).toBe(21500);
    expect(dashboard.overview.outputTokens).toBe(1000);
    expect(dashboard.overview.totalTokens).toBe(26000);
    expect(dashboard.overview.topLevelSessions).toBe(1);
    expect(dashboard.overview.subagentSessions).toBe(1);
    expect(dashboard.overview.activeSessions).toBe(1);
    expect(dashboard.overview.toolCallCount).toBe(4);
    expect(dashboard.overview.errorCount).toBe(1);

    expect(dashboard.sessions).toHaveLength(1);
    expect(dashboard.sessions[0].title).toBe("Monitor Build Session");
    expect(dashboard.sessions[0].subagentCount).toBe(1);
    expect(dashboard.sessions[0].rolledUpTokens).toBe(26000);
    expect(dashboard.tools[0]).toMatchObject({ name: "read_file", callCount: 2 });

    const detail = buildSessionDetail({
      conversationId: "parent-conv-1111",
      transcripts,
      conversations,
      preferences: DEFAULT_PREFERENCES,
    });
    expect(detail?.turns).toHaveLength(2);
    expect(detail?.errors).toHaveLength(1);
  });
});

describe("MCP server integration", () => {
  it("exposes MCP App resource, entrypoints, and app-only tools", async () => {
    const { root, dataDir, htmlPath } = createFixtureAntigravityDir();
    const server = createMonitorServer({
      antigravityDir: root,
      dataDir,
      htmlPath,
    });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    const toolsRes = await client.listTools();
    const openTool = toolsRes.tools.find((t) => t.name === "open_usage_monitor");
    expect(openTool).toBeDefined();
    expect((openTool?._meta as Record<string, unknown>)?.ui).toEqual({
      resourceUri: APP_RESOURCE_URI,
    });

    const agUiMeta = (openTool?._meta as Record<string, unknown>)?.[
      "com.google.antigravity/ui"
    ] as { entrypoints: Array<{ type: string; title: string }> };
    expect(agUiMeta.entrypoints).toEqual([
      { type: "aux_pane", title: "Usage Monitor" },
      { type: "global", title: "Usage Monitor" },
    ]);

    const appOnlyTool = toolsRes.tools.find((t) => t.name === "app_get_dashboard_data");
    expect((appOnlyTool?._meta as Record<string, unknown>)?.ui).toEqual({
      visibility: ["app"],
    });

    const resourceRes = await client.readResource({ uri: APP_RESOURCE_URI });
    expect(resourceRes.contents[0].mimeType).toBe(APP_MIME_TYPE);
    expect("text" in resourceRes.contents[0] && resourceRes.contents[0].text).toContain(
      "Monitor Test",
    );

    // Entrypoint calls pass {} (empty args).
    const openRes = await client.callTool({ name: "open_usage_monitor", arguments: {} });
    const openStructured = openRes.structuredContent as unknown as DashboardPayload;
    expect(openStructured.overview.totalTokens).toBe(26000);

    const detailRes = await client.callTool({
      name: "app_get_session_detail",
      arguments: { conversationId: "parent-conv-1111" },
    });
    const detailStructured = detailRes.structuredContent as unknown as SessionDetailPayload;
    expect(detailStructured.turns).toHaveLength(2);

    const storageRes = await client.callTool({
      name: "app_get_storage_stats",
      arguments: {},
    });
    const storageStructured = storageRes.structuredContent as unknown as StorageStats;
    expect(storageStructured.totalBytes).toBeGreaterThan(0);

    await client.close();
    await server.close();
  });
});
