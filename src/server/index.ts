import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  aggregateDashboard,
  buildSessionDetail,
  formatDashboardSummaryText,
} from "./aggregator.js";
import { AntigravityDataCollector } from "./collector.js";
import { loadPreferences, savePreferences } from "./preferences.js";
import type { DashboardView, TimeRange } from "./types.js";

export const APP_RESOURCE_URI = "ui://antigravity-monitor/dashboard.html";
export const APP_MIME_TYPE = "text/html;profile=mcp-app";

const TIME_RANGE_SCHEMA = z.enum(["24h", "7d", "30d", "all"]);
const VIEW_SCHEMA = z.enum(["overview", "models", "sessions", "tools", "storage"]);

export interface MonitorServerOptions {
  antigravityDir?: string;
  dataDir?: string;
  htmlPath?: string;
}

function resolveDefaultHtmlPath(): string {
  if (process.env.ANTIGRAVITY_MONITOR_HTML && process.env.ANTIGRAVITY_MONITOR_HTML.trim()) {
    return path.resolve(process.env.ANTIGRAVITY_MONITOR_HTML.trim());
  }
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  // Built server lives in dist/server.mjs alongside dist/index.html.
  const builtPath = path.join(currentDir, "index.html");
  if (fs.existsSync(builtPath)) {
    return builtPath;
  }
  return path.resolve(currentDir, "../../dist/index.html");
}

function resolveDefaultDataDir(): string {
  if (process.env.ANTIGRAVITY_MONITOR_DATA_DIR && process.env.ANTIGRAVITY_MONITOR_DATA_DIR.trim()) {
    return path.resolve(process.env.ANTIGRAVITY_MONITOR_DATA_DIR.trim());
  }
  return path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "antigravity-monitor");
}

function printHelpAndExit(): never {
  console.log(
    [
      "Antigravity Usage Monitor (MCP App Server)",
      "",
      "Usage:",
      "  antigravity-monitor [--data-dir=<path>] [--antigravity-dir=<path>] [--html=<path>]",
      "",
      "Options:",
      "  --data-dir=<path>         Directory for persisted plugin preferences",
      "  --antigravity-dir=<path>  Override Antigravity data directory (default: ~/.gemini/antigravity)",
      "  --html=<path>             Override bundled MCP App HTML file (dev hot-reload)",
      "  -h, --help                Show this help message and exit",
    ].join("\n"),
  );
  process.exit(0);
}

function parseCliArgs(argv: string[]): MonitorServerOptions {
  const opts: MonitorServerOptions = {};
  for (const arg of argv) {
    if (arg === "-h" || arg === "--help") {
      printHelpAndExit();
    } else if (arg.startsWith("--data-dir=") || arg.startsWith("--data_dir=")) {
      opts.dataDir = arg.slice(arg.indexOf("=") + 1);
    } else if (arg.startsWith("--antigravity-dir=") || arg.startsWith("--antigravity_dir=")) {
      opts.antigravityDir = arg.slice(arg.indexOf("=") + 1);
    } else if (arg.startsWith("--html=")) {
      opts.htmlPath = arg.slice(arg.indexOf("=") + 1);
    }
  }
  return opts;
}

/**
 * Creates a configured Antigravity Monitor MCP server instance.
 */
export function createMonitorServer(options: MonitorServerOptions = {}): McpServer {
  const collector = new AntigravityDataCollector(options.antigravityDir);
  const dataDir = options.dataDir ? path.resolve(options.dataDir) : resolveDefaultDataDir();
  const htmlPath = options.htmlPath ? path.resolve(options.htmlPath) : resolveDefaultHtmlPath();

  const server = new McpServer({
    name: "antigravity-monitor",
    version: "0.1.0",
  });

  const buildPayload = (range?: TimeRange, workspace?: string | null) => {
    const preferences = loadPreferences(dataDir);
    const effectiveRange = range ?? preferences.defaultRange;
    const transcripts = collector.collectTranscripts();
    const { sqliteAvailable, conversations } = collector.collectConversationMetadata();
    return aggregateDashboard({
      transcripts,
      conversations,
      sqliteAvailable,
      antigravityDir: collector.getAntigravityDir(),
      preferences,
      range: effectiveRange,
      workspaceFilter: workspace ?? null,
    });
  };

  // 1. Register the self-contained MCP App HTML resource.
  server.registerResource(
    "usage-monitor-app",
    APP_RESOURCE_URI,
    {
      title: "Antigravity Usage Monitor",
      description: "Interactive dashboard monitoring local Antigravity Desktop usage.",
      mimeType: APP_MIME_TYPE,
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
    async () => {
      const targetHtml =
        process.env.ANTIGRAVITY_MONITOR_HTML?.trim()
          ? path.resolve(process.env.ANTIGRAVITY_MONITOR_HTML.trim())
          : htmlPath;

      if (!fs.existsSync(targetHtml)) {
        throw new Error(
          `MCP App bundle not found at ${targetHtml}. Run "npm run build" before launching the server.`,
        );
      }

      const html = fs.readFileSync(targetHtml, "utf8");
      return {
        contents: [
          {
            uri: APP_RESOURCE_URI,
            mimeType: APP_MIME_TYPE,
            text: html,
            _meta: {
              ui: {
                prefersBorder: false,
              },
            },
          },
        ],
      };
    },
  );

  // 2. Primary UI tool with both side-pane (aux_pane) and full-page sidebar (global) entrypoints.
  server.registerTool(
    "open_usage_monitor",
    {
      title: "Usage Monitor",
      description:
        "Open the interactive Antigravity Desktop usage monitor dashboard showing token usage, cache hit rate, model breakdown, active sessions, subagent rollups, and tool statistics.",
      inputSchema: {
        range: TIME_RANGE_SCHEMA.optional().describe("Time window: 24h, 7d, 30d, or all."),
        view: VIEW_SCHEMA.optional().describe(
          "Initial dashboard tab: overview, models, sessions, tools, or storage.",
        ),
        workspace: z.string().optional().describe("Optional workspace display name filter."),
      },
      _meta: {
        ui: {
          resourceUri: APP_RESOURCE_URI,
        },
        "com.google.antigravity/ui": {
          entrypoints: [
            { type: "aux_pane", title: "Usage Monitor" },
            { type: "global", title: "Usage Monitor" },
          ],
        },
      },
    },
    async (args) => {
      const payload = buildPayload(args?.range, args?.workspace ?? null);
      const initialView: DashboardView = args?.view ?? "overview";
      // Keep trajectory structuredContent compact (< 1 MiB) by capping initial sessions list;
      // the app can request full details via app_get_dashboard_data.
      const compactPayload = {
        ...payload,
        initialView,
        sessions: payload.sessions.slice(0, 40),
        tools: payload.tools.slice(0, 25),
      };
      return {
        content: [{ type: "text", text: formatDashboardSummaryText(payload) }],
        structuredContent: compactPayload as unknown as Record<string, unknown>,
      };
    },
  );

  // 3. Lightweight text/data summary tool for quick model Q&A without opening the UI.
  server.registerTool(
    "get_usage_summary",
    {
      title: "Get Usage Summary",
      description:
        "Query local Antigravity Desktop token, model, workspace, session, and tool usage metrics as structured data and summary text without opening the UI.",
      inputSchema: {
        range: TIME_RANGE_SCHEMA.optional().describe("Time window: 24h, 7d, 30d, or all."),
        workspace: z.string().optional().describe("Optional workspace display name filter."),
      },
    },
    async (args) => {
      const payload = buildPayload(args?.range, args?.workspace ?? null);
      const summaryData = {
        generatedAt: payload.generatedAt,
        range: payload.range,
        workspaceFilter: payload.workspaceFilter,
        overview: payload.overview,
        topModels: payload.models.slice(0, 10),
        topProjects: payload.projects.slice(0, 10),
        topTools: payload.tools.slice(0, 15),
      };
      return {
        content: [{ type: "text", text: formatDashboardSummaryText(payload) }],
        structuredContent: summaryData as unknown as Record<string, unknown>,
      };
    },
  );

  // 4. App-only tool: full dashboard refresh and filtering.
  server.registerTool(
    "app_get_dashboard_data",
    {
      title: "Fetch Dashboard Data",
      description: "App-only endpoint to fetch filtered usage metrics and time-series data.",
      inputSchema: {
        range: TIME_RANGE_SCHEMA.optional(),
        workspace: z.string().nullable().optional(),
      },
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async (args) => {
      const payload = buildPayload(args?.range, args?.workspace ?? null);
      return {
        content: [{ type: "text", text: `Loaded usage data for ${payload.range}.` }],
        structuredContent: payload as unknown as Record<string, unknown>,
      };
    },
  );

  // 5. App-only tool: session drill-down.
  server.registerTool(
    "app_get_session_detail",
    {
      title: "Fetch Session Detail",
      description: "App-only endpoint to inspect turn-by-turn token usage for one conversation.",
      inputSchema: {
        conversationId: z.string().min(1),
      },
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async ({ conversationId }) => {
      const preferences = loadPreferences(dataDir);
      const transcripts = collector.collectTranscripts();
      const { conversations } = collector.collectConversationMetadata();
      const detail = buildSessionDetail({
        conversationId,
        transcripts,
        conversations,
        preferences,
      });
      if (!detail) {
        return {
          isError: true,
          content: [{ type: "text", text: `Conversation ${conversationId} not found.` }],
        };
      }
      return {
        content: [{ type: "text", text: `Loaded ${detail.turns.length} turns.` }],
        structuredContent: detail as unknown as Record<string, unknown>,
      };
    },
  );

  // 6. App-only tool: local storage breakdown.
  server.registerTool(
    "app_get_storage_stats",
    {
      title: "Fetch Storage Stats",
      description: "App-only endpoint to inspect local Antigravity Desktop storage footprint.",
      inputSchema: {},
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async () => {
      const stats = collector.collectStorageStats();
      return {
        content: [{ type: "text", text: `Scanned ${stats.totalBytes} bytes.` }],
        structuredContent: stats as unknown as Record<string, unknown>,
      };
    },
  );

  // 7. App-only tool: eager preference persistence.
  server.registerTool(
    "app_save_preferences",
    {
      title: "Save Preferences",
      description: "App-only endpoint to persist user monitor preferences to PLUGIN_DATA.",
      inputSchema: {
        defaultRange: TIME_RANGE_SCHEMA.optional(),
        showEstimatedCost: z.boolean().optional(),
        autoRefreshSeconds: z.union([z.literal(0), z.literal(10), z.literal(30)]).optional(),
        dailyTokenBudget: z.number().positive().nullable().optional(),
        weeklyTokenBudget: z.number().positive().nullable().optional(),
        customModelRates: z
          .record(
            z.string(),
            z.object({
              inputPerMillion: z.number().min(0),
              cacheReadPerMillion: z.number().min(0),
              outputPerMillion: z.number().min(0),
            }),
          )
          .optional(),
      },
      _meta: {
        ui: {
          visibility: ["app"],
        },
      },
    },
    async (patch) => {
      const updated = savePreferences(dataDir, patch);
      return {
        content: [{ type: "text", text: "Preferences saved." }],
        structuredContent: updated as unknown as Record<string, unknown>,
      };
    },
  );

  return server;
}

/**
 * Starts the stdio MCP server when executed directly.
 */
async function main() {
  const options = parseCliArgs(process.argv.slice(2));
  const server = createMonitorServer(options);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

function isDirectMainModule(): boolean {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
  }
}

if (isDirectMainModule()) {
  main().catch((err) => {
    console.error("[antigravity-monitor] Fatal error:", err);
    process.exit(1);
  });
}
