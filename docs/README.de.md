<div align="center">
  <img src="../assets/logo.png" alt="Antigravity Monitor MCP" width="120" height="120" />
  <h1>Antigravity Monitor MCP</h1>
  <p>
    <strong>Lokale MCP App für Echtzeit-Telemetrie von Antigravity Desktop.</strong><br />
    Überwache Tokens, Cache-Trefferquote, Modelle, Subagent-Summen, Tool-Aufrufe und Speicherplatz – 100 % lokal und schreibgeschützt.
  </p>

  <p>
    <img src="https://img.shields.io/badge/MCP_Apps-SEP--1865-0EA5E9?style=flat-square" alt="MCP Apps SEP-1865" />
    <img src="https://img.shields.io/badge/Node.js-22.5%2B-10B981?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.5+" />
    <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Privacy-100%25_Local-6366F1?style=flat-square" alt="100% Local" />
    <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-64748B?style=flat-square" alt="MIT License" /></a>
  </p>

  <p>
    <a href="../README.md">English</a> ·
    <a href="./README.zh-CN.md">简体中文</a> ·
    <strong>Deutsch</strong> ·
    <a href="./README.fr.md">Français</a> ·
    <a href="./README.ja.md">日本語</a> ·
    <a href="./README.ko.md">한국어</a>
  </p>

  <p>
    <a href="#quick-start">Schnellstart</a> ·
    <a href="#preview">Vorschau</a> ·
    <a href="#features">Funktionen</a> ·
    <a href="#usage">Nutzung</a> ·
    <a href="#privacy">Datenschutz</a> ·
    <a href="#reference">Referenz</a>
  </p>

  <br />

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/screenshots/overview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/screenshots/overview-light.png" />
    <img src="../assets/screenshots/overview-dark.png" alt="Antigravity Monitor MCP Übersicht" width="100%" />
  </picture>
</div>

---

<a id="preview"></a>
## Vorschau

<table>
  <tr>
    <td width="64%" align="center" valign="top">
      <img src="../assets/screenshots/overview-light.png" alt="Helles Design Übersicht" width="100%" /><br />
      <sub><strong>Adaptives helles Design</strong> — synchronisiert sich live mit dem Antigravity-Theme</sub>
      <br /><br />
      <img src="../assets/screenshots/tools-storage-dark.png" alt="Tools und lokaler Speicher" width="100%" /><br />
      <sub><strong>Tools &amp; Lokaler Speicher</strong> — Tool-Häufigkeit &amp; Speicherbelegung</sub>
    </td>
    <td width="36%" align="center" valign="top">
      <img src="../assets/screenshots/side-pane-dark.png" alt="Seitenleisten-Ansicht" width="100%" /><br />
      <sub><strong>Seitenleiste (<code>aux_pane</code>)</strong> — kompakte 2×2-KPIs &amp; Attach Snapshot</sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>
## Funktionen

| | Funktion | Details |
| :-: | :--- | :--- |
| **📊** | **Token- & Cache-Telemetrie** | Ungecachte Eingaben, Cache-Reads, Ausgaben und **Cache-Trefferquote %** für `24h`, `7d`, `30d` und `all`. |
| **🧠** | **Modelle & Kostenschätzung** | Aufrufe, Token-Anteile, Cache-Effizienz und optional konfigurierbare USD-Preise pro Modell. |
| **🌿** | **Sessions & Subagents** | Fasst Subagents unter der Haupt-Session zusammen – inkl. aufklappbarer Baumansicht & **Session Inspector**. |
| **🧰** | **Tools & Speicherplatz** | Top-Tool-Rankings (`read_file`, `edit_file`, `run_command`, …) und Speicheranalyse von `~/.gemini/antigravity`. |
| **🎨** | **Native Antigravity-UI** | Öffnet sich in der **linken Seitenleiste** (`global`) oder im **Seitenpanel** (`aux_pane`) mit automatischem Hell/Dunkel-Modus. |
| **⚡** | **Keine nativen Addons** | Integriertes schreibgeschütztes `node:sqlite` + inkrementeller `(mtime, size)`-Cache für blitzschnelle Updates. |

---

<a id="quick-start"></a>
## Schnellstart

**Voraussetzungen:** Antigravity Desktop · Node.js `>= 22.5` · macOS / Linux / WSL

### 1. Ein-Prompt-Installation *(Empfohlen)*

Kopiere diesen Prompt direkt in **Antigravity Desktop**:

```text
Installiere das Antigravity Monitor MCP Plugin von https://github.com/super-juejue/antigravity_monitor_mcp.git: Klone es nach ~/.gemini/config/plugins/antigravity-monitor, prüfe Node.js >= 22.5, führe `npm install && npm run build` aus und lade den MCP-Server `antigravity-monitor_monitor` neu, damit ich Monitor in der Seitenleiste öffnen kann.
```

### 2. Manuelle Installation

```bash
mkdir -p ~/.gemini/config/plugins
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git ~/.gemini/config/plugins/antigravity-monitor
cd ~/.gemini/config/plugins/antigravity-monitor
npm install && npm run build
```

Antigravity Desktop erkennt Plugins unter `~/.gemini/config/plugins/` automatisch – keine manuelle Konfiguration erforderlich.

<details>
<summary><strong>Entwickler-Installation (beliebiger Ordner + Symlink / Kopie)</strong></summary>

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install && npm run build

npm run install:plugin       # Symlink nach ~/.gemini/config/plugins/antigravity-monitor
# oder
npm run install:plugin:copy  # Eigenständiges Bundle kopieren
```

</details>

---

<a id="usage"></a>
## Nutzung

Öffne **Monitor** über einen von drei nativen Zugängen:

1. **Linke Seitenleiste** — Klicke auf **Monitor** für die Vollbildansicht.
2. **Seitenpanel (`aux_pane`)** — Klicke auf **`+`** im Hilfspanel und wähle **Monitor** *(mit **Attach Snapshot** für den Chat)*.
3. **Chat** — Frage einfach: *„Öffne Monitor für die letzten 7 Tage“* oder *„Wie hoch ist meine Cache-Trefferquote heute?“*

> **Nicht sofort sichtbar?** Öffne **Settings → MCP Servers**, aktualisiere `antigravity-monitor_monitor` oder lade das Fenster neu (`Cmd + R` / `Ctrl + R`).

---

<a id="privacy"></a>
## Datenschutz

**100 % lokal, keine Telemetrie, keine ausgehenden Netzwerkanfragen.**

| Lokaler Pfad | Modus | Zweck |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | Schreibgeschützt | Tokens, Modelle, Tool-Aufrufe und Fehler |
| `~/.gemini/antigravity/conversation_summaries.db` | Schreibgeschützt | Titel, Workspaces, Live-Status, Subagent-Beziehungen |
| `~/.gemini/antigravity/*` | Schreibgeschützt | Lokale Speicherplatzanalyse bei Bedarf |
| `${PLUGIN_DATA}/preferences.json` | Plugin-eigen | Budgets, Auto-Refresh, eigene Modellpreise |

---

<a id="reference"></a>
## Referenz

<details>
<summary><strong>MCP-Tools &amp; UI-Ressource</strong></summary>

| Name | Sichtbarkeit | Aufgabe |
| :--- | :--- | :--- |
| `ui://antigravity-monitor/dashboard.html` | UI-Ressource | Eigenständiges React-Bundle (`text/html;profile=mcp-app`) |
| `open_usage_monitor` | Model + App | Startet das Dashboard (`aux_pane` &amp; `global`) |
| `get_usage_summary` | Model | Text- und JSON-Zusammenfassung für Chat-Fragen |
| `app_get_dashboard_data` | Nur App | Gefilterte Zeitreihen, Modelle, Workspaces, Sessions, Tools |
| `app_get_session_detail` | Nur App | Rundenweiser Verlauf, Tools und Fehler einer Session |
| `app_get_storage_stats` | Nur App | Speicherbelegung unter `~/.gemini/antigravity` |
| `app_save_preferences` | Nur App | Sofortige Speicherung der Einstellungen in `${PLUGIN_DATA}` |

</details>

<details>
<summary><strong>Aktualisieren &amp; Deinstallieren</strong></summary>

#### Aktualisieren

```bash
cd ~/.gemini/config/plugins/antigravity-monitor
git pull && npm install && npm run build
```

Danach `antigravity-monitor_monitor` unter **Settings → MCP Servers** neu starten.

#### Deinstallieren

In **Skills & Customizations → Monitor** deaktivieren/entfernen oder ausführen:

```bash
rm -rf ~/.gemini/config/plugins/antigravity-monitor
# Oder bei Entwickler-Installation:
npm run uninstall:plugin
```

</details>

<details>
<summary><strong>Entwicklung &amp; Fehlerbehebung</strong></summary>

```bash
npm run typecheck   # TypeScript-Prüfung
npm test            # Unit- & MCP-Integrationstests
npm run build       # Erstellt dist/index.html & dist/server.mjs
```

- **UI Hot-Reload**: `ANTIGRAVITY_MONITOR_HTML=/pfad/zu/dist/index.html` setzen, `npm run build:app` ausführen und Ansicht neu öffnen.
- **Eigener Datenpfad**: `ANTIGRAVITY_DATA_DIR=/pfad/zu/antigravity` setzen.
- **Selbsttest**: `bash ~/.gemini/config/plugins/antigravity-monitor/bin/antigravity-monitor --help`.

</details>

---

<div align="center">
  <sub>MIT License · Built with <a href="https://github.com/modelcontextprotocol/ext-apps">@modelcontextprotocol/ext-apps</a> &amp; <a href="https://github.com/modelcontextprotocol/typescript-sdk">@modelcontextprotocol/sdk</a></sub>
</div>
