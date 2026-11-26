<p align="center">
  <img src="./assets/logo.png" alt="Antigravity Usage Monitor Logo" width="128" height="128" />
</p>

<h1 align="center">Antigravity Usage Monitor (MCP App)</h1>

<p align="center">
  An official-pattern <strong>Antigravity MCP App</strong> plugin (implementing <a href="https://github.com/modelcontextprotocol/ext-apps">MCP Apps / SEP-1865</a> and Antigravity UI extensions) for monitoring local <strong>Antigravity Desktop</strong> usage—100% on-device and read-only.
</p>

## Features

- **Real-Time & Historical Token Telemetry**: Tracks uncached input tokens, prompt cache reads, output tokens, and overall **Cache Hit Rate (%)** across `24h`, `7d`, `30d`, and `all` windows.
- **Model Distribution & Configurable Cost Estimates**: Breaks down turns, token volumes, cache efficiency, and optional user-configurable USD cost estimates per model.
- **Sessions, Workspaces & Subagent Rollups**: Rolls up child subagent consumption into parent conversations with expandable subagent trees and a **Session Inspector** for turn-by-turn token progression, tools invoked, and error logs.
- **Tool Frequency & Local Storage Footprint**: Ranks top tool invocations (`read_file`, `edit_file`, `run_command`, `call_mcp_tool`, etc.) and scans `~/.gemini/antigravity` disk usage on demand.
- **Native Antigravity Surfaces & Theming**:
  - Opens full-page from the **left sidebar** (`global` entrypoint), in the **auxiliary side pane** (`aux_pane` entrypoint), or inline from chat.
  - Syncs live with Antigravity Light and Dark themes via `@modelcontextprotocol/ext-apps/react` (`useHostStyles`).
  - Supports attaching filtered usage snapshots directly to your next chat message (`updateModelContext`) when opened in a conversation surface.
- **Zero Native Dependencies & Fast Incremental Scans**: Uses Node.js built-in read-only `node:sqlite` (with automatic filesystem fallback) and an in-memory `(mtime, size)` transcript cache.

---

## Prerequisites

- **Antigravity Desktop** installed and running.
- **Node.js 22.5+** (Node.js 24.x recommended; required for built-in `node:sqlite` with zero native compilation).
- **Platform**: macOS, Linux, or Windows via WSL / Git Bash (the launcher script runs via `bash` and automatically resolves `node` from `PATH`, Homebrew, `nvm`, `fnm`, `volta`, `asdf`, or `mise`).

Verify your Node.js version before installing:

```bash
node -v
# Expected: v22.5.0 or newer (e.g. v24.x)
```

---

## Installation

Choose whichever installation method fits your workflow best.

### Option 1: Direct Install into Antigravity Plugins (Recommended for Most Users)

Clone directly into Antigravity's global plugins directory and build:

```bash
mkdir -p ~/.gemini/config/plugins
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git ~/.gemini/config/plugins/antigravity-monitor
cd ~/.gemini/config/plugins/antigravity-monitor
npm install
npm run build
```

Because the repository lives directly inside `~/.gemini/config/plugins/antigravity-monitor`, you do not need to manage symlinks and future updates are a single `git pull`.

### Option 2: Clone Anywhere & Install via Script (Recommended for Developers)

If you prefer keeping the source repository in your own code directory:

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install
npm run build

# Symlink into ~/.gemini/config/plugins/antigravity-monitor (live dev updates)
npm run install:plugin

# Or copy a standalone bundle (independent of your source checkout)
# npm run install:plugin:copy
```

### Option 3: Ask Antigravity to Install It for You

Open a chat in **Antigravity Desktop** and paste:

> Clone `https://github.com/super-juejue/antigravity_monitor_mcp.git` into `~/.gemini/config/plugins/antigravity-monitor`, run `npm install && npm run build`, and refresh MCP servers so I can use the Antigravity Usage Monitor plugin.

---

## Activation & How to Open

Antigravity Desktop automatically discovers any directory under `~/.gemini/config/plugins/` that contains a `plugin.json`. No manual editing of `config.json` or `mcp_config.json` is required.

Once built and installed, open **Usage Monitor** in any of three ways:

1. **Left Sidebar (Full-Page Global View)**: Click **Usage Monitor** in the left-hand navigation sidebar.
2. **Auxiliary Side Pane**: Click the **`+`** button in the right-hand auxiliary pane and choose **Usage Monitor**.
3. **Chat Prompt**: Ask the agent directly in any conversation, for example:
   - *"Open the Usage Monitor dashboard for the last 7 days"*
   - *"How many tokens did I use today and what is my cache hit rate?"*
   - *"Which project and model consumed the most tokens this week?"*

> **Tip:** If **Usage Monitor** does not appear immediately after a fresh install, open **Settings → MCP Servers** (or **Skills & Customizations**), confirm **Antigravity Monitor** is enabled, and click **Refresh / Restart** on `antigravity-monitor_monitor`—or reload the Antigravity Desktop window (`Cmd + R` on macOS / `Ctrl + R` on Linux).

---

## Updating

If you installed via **Option 1**:

```bash
cd ~/.gemini/config/plugins/antigravity-monitor
git pull
npm install
npm run build
```

If you installed via **Option 2 (symlink)**:

```bash
cd /path/to/antigravity_monitor_mcp
git pull
npm install
npm run build
```

*(If you used `npm run install:plugin:copy`, re-run `npm run install:plugin:copy` after `npm run build`.)*

Then restart `antigravity-monitor_monitor` from Antigravity's **MCP Servers** settings (or reload the window) so the running process picks up the updated server bundle.

---

## Uninstalling

- **In Antigravity Desktop**: Open **Skills & Customizations → Antigravity Monitor** and disable or uninstall it.
- **Via CLI**:
  - If installed via Option 1:
    ```bash
    rm -rf ~/.gemini/config/plugins/antigravity-monitor
    ```
  - If installed via Option 2:
    ```bash
    npm run uninstall:plugin
    ```
- Optional: remove saved user preferences at `~/.gemini/antigravity/plugin_data/antigravity-monitor`.

---

## Troubleshooting

| Symptom | Fix |
| :--- | :--- |
| **Plugin or `Usage Monitor` entry does not appear** | Confirm `~/.gemini/config/plugins/antigravity-monitor/plugin.json` exists and `npm run build` produced both `dist/server.mjs` and `dist/index.html`. Then refresh MCP servers in Antigravity Settings or reload the window. |
| **MCP server fails to start (`Node.js not found`)** | Install Node.js `>= 22.5` (via Homebrew, `nvm`, `fnm`, or `volta`) and verify `node -v`. |
| **Verify the server manually from a terminal** | Run `bash ~/.gemini/config/plugins/antigravity-monitor/bin/antigravity-monitor --help` or run `npm test` inside the repo to verify the collector, SQLite reader, and MCP tools. |
| **Empty metrics / 0 transcripts** | By default the server reads `~/.gemini/antigravity`. If your Antigravity data lives elsewhere, set `ANTIGRAVITY_DATA_DIR=/path/to/antigravity`. |

---

## Data Sources & Privacy

All metrics are computed **100% locally** with zero outbound network requests:

| Local Path | Access | Purpose |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | Read-only | Planner turn tokens, models, timestamps, tool calls, and errors |
| `~/.gemini/antigravity/conversation_summaries.db` | Read-only | Session titles, workspaces, live running state, and parent-child subagent links |
| `~/.gemini/antigravity/*` | Read-only (`stat`) | Local disk footprint breakdown |
| `${PLUGIN_DATA}/preferences.json` | Plugin-owned | Persisted settings (default window, budgets, auto-refresh, custom model rates) |

---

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

---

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
├── assets/logo.png              # Transparent mascot plugin icon (512x512)
├── bin/antigravity-monitor      # Node.js launcher (resolves PATH / Homebrew / nvm / fnm / volta / asdf / mise)
├── skills/usage-monitor/        # Companion agent skill
├── src/
│   ├── server/                  # MCP server, incremental collector, aggregator, preferences
│   └── app/                     # React + Vite single-file MCP App UI & SVG charts
├── scripts/                     # Server bundler & local plugin installer/uninstaller
└── tests/                       # Vitest unit & MCP protocol integration tests
```

## License

MIT — see [LICENSE](./LICENSE).
