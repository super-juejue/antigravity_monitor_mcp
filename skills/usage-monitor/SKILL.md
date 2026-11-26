---
name: usage-monitor
description: Monitor local Antigravity Desktop token consumption, cache efficiency, model usage, active sessions, subagent rollups, tool frequency, and local disk footprint using the Antigravity Monitor MCP App.
---

# Antigravity Usage Monitor

Use the `antigravity-monitor` MCP server tools whenever the user asks about their Antigravity Desktop usage, token spend, cache hit rate, model breakdown, active sessions, or local storage consumption.

## Tool Selection

- Call `open_usage_monitor` when the user wants to view, explore, or monitor the interactive dashboard (in the side pane or inline). Pass optional `range` (`24h`, `7d`, `30d`, `all`), `view`, or `workspace` filters when specified.
- Call `get_usage_summary` when the user only asks a quick factual question in chat (for example, "How many tokens did I use today?" or "Which model did I use most this week?") and does not need the dashboard opened.
