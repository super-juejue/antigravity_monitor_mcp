# Antigravity Usage Monitor (MCP App)

An official-pattern **Antigravity MCP App** (implementing [MCP Apps / SEP-1865](https://github.com/modelcontextprotocol/ext-apps) and Antigravity UI extensions) for monitoring local **Antigravity Desktop** usage—entirely on-device and read-only.

## Features

- **Real-Time & Historical Token Telemetry**: Tracks uncached input tokens, prompt cache reads, output tokens, and overall **Cache Hit Rate (%)** across `24h`, `7d`, `30d`, and `all` time windows.
- **Model Distribution & Configurable Cost Estimates**: Breaks down turns, token volumes, cache efficiency, and optional user-configurable USD cost estimates per model.
- **Sessions, Workspaces & Subagent Rollups**: Rolls up child subagent consumption into parent conversations with expandable child trees and a **Session Inspector** for turn-by-turn token growth, tools used, and error logs.
- **Tool Frequency & Local Storage Footprint**: Ranks top tool invocations (`read_file`, `edit_file`, `run_command`, `call_mcp_tool`, etc.) and scans `~/.gemini/antigravity` disk usage on demand.
- **Native Antigravity Surfaces & Theming**:
  - Opens full-page from the **left sidebar** (`global` entrypoint), in the **auxiliary side pane** (`aux_pane` entrypoint), or inline from chat.
  - Syncs live with Antigravity Light and Dark themes via `@modelcontextprotocol/ext-apps/react` (`useHostStyles`).
  - Supports attaching filtered usage snapshots directly to the next chat message (`updateModelContext`) when opened in a conversation surface.
- **Zero Native Dependencies & Fast Incremental Scans**: Uses Node.js built-in read-only `node:sqlite` (with automatic filesystem fallback) and an in-memory `(mtime, size)` transcript cache.

## Data Sources & Privacy

All metrics are computed **100% locally** with zero outbound network requests:

| Local Path | Access | Purpose |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | Read-only | Planner turn tokens, models, timestamps, tool calls, and errors |
| `~/.gemini/antigravity/conversation_summaries.db` | Read-only | Session titles, workspaces, live running state, and parent-child subagent links |
| `~/.gemini/antigravity/*` | Read-only (`stat`) | Local disk footprint breakdown |
| `${PLUGIN_DATA}/preferences.json` | Plugin-owned | Persisted settings (default window, budgets, auto-refresh, custom model rates) |

## Requirements

- **Node.js 22.5+** (tested on Node.js 24.x with built-in `node:sqlite`)
- **Antigravity Desktop**

## Installation

### 1. Clone, install dependencies, and build

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install
npm run build
```

### 2. Install as an Antigravity Plugin

Run the helper script to symlink the repository into `~/.gemini/config/plugins/antigravity-monitor`:

```bash
npm run install:plugin
```

Antigravity Desktop discovers plugins under `~/.gemini/config/plugins/` automatically:
- Open **Usage Monitor** full-page from the **left sidebar**.
- Open **Usage Monitor** in the **side pane** via the `+` menu.
- Ask the agent directly in chat (for example, *"Open the Usage Monitor dashboard"* or *"How many tokens did I use today?"*).

## MCP Tools & Resource Surface

| Name | Visibility | Purpose |
| :--- | :--- | :--- |
| `ui://antigravity-monitor/dashboard.html` | UI Resource (`text/html;profile=mcp-app`) | Self-contained single-file React dashboard bundle |
| `open_usage_monitor` | Model + App (`aux_pane` & `global` entrypoints) | Opens or updates the interactive dashboard (`range`, `view`, `workspace` optional) |
| `get_usage_summary` | Model | Returns concise usage summary text & structured JSON without opening the UI |
| `app_get_dashboard_data` | App only | Fetches filtered time-series, models, workspaces, sessions, and tools |
| `app_get_session_detail` | App only | Loads turn-by-turn metrics, tool breakdown, and errors for one conversation |
| `app_get_storage_stats` | App only | Scans local `~/.gemini/antigravity` directory sizes |
| `app_save_preferences` | App only | Eagerly persists settings to `${PLUGIN_DATA}/preferences.json` |

## Development

```bash
# Type-check server, UI, and tests
npm run typecheck

# Run unit and MCP protocol integration tests
npm test

# Rebuild single-file UI (dist/index.html) and bundled server (dist/server.mjs)
npm run build
```

### Fast UI Iteration

The server honors the `ANTIGRAVITY_MONITOR_HTML` environment variable so you can rebuild the UI (`npm run build:app`) and reopen the view without restarting the MCP server. After server-side changes (`npm run build:server`), restart the `antigravity-monitor_monitor` server from Antigravity's **MCP Servers** settings or via `RefreshMcpServers`.

## Project Structure

```text
antigravity_monitor_mcp/
├── plugin.json                  # Official Antigravity plugin manifest
├── mcp_config.json              # MCP server config using ${PLUGIN_ROOT} & ${PLUGIN_DATA}
├── assets/logo.svg              # High-contrast vector plugin icon
├── bin/antigravity-monitor      # Node.js launcher (resolves Homebrew / nvm / PATH)
├── skills/usage-monitor/        # Companion agent skill
├── src/
│   ├── server/                  # MCP server, incremental collector, aggregator, preferences
│   └── app/                     # React + Vite single-file MCP App UI & SVG charts
├── scripts/                     # Server bundler & local plugin installer
└── tests/                       # Vitest unit & MCP protocol integration tests
```

## License

MIT — see [LICENSE](./LICENSE).
