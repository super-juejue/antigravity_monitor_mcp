<div align="center">
  <img src="../assets/logo.png" alt="Antigravity Monitor MCP" width="120" height="120" />
  <h1>Antigravity Monitor MCP</h1>
  <p>
    <strong>面向 Antigravity Desktop 的本地优先实时用量监控 MCP App。</strong><br />
    追踪 Token 消耗、缓存命中率、模型分布、子 Agent 汇总、工具调用频率与本地存储占用——100% 本地只读运行。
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
    <strong>简体中文</strong> ·
    <a href="./README.de.md">Deutsch</a> ·
    <a href="./README.fr.md">Français</a> ·
    <a href="./README.ja.md">日本語</a> ·
    <a href="./README.ko.md">한국어</a>
  </p>

  <p>
    <a href="#quick-start">快速安装</a> ·
    <a href="#preview">界面预览</a> ·
    <a href="#features">核心功能</a> ·
    <a href="#usage">使用方式</a> ·
    <a href="#privacy">隐私安全</a> ·
    <a href="#reference">参考文档</a>
  </p>

  <br />

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/screenshots/overview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/screenshots/overview-light.png" />
    <img src="../assets/screenshots/overview-dark.png" alt="Antigravity Monitor MCP 总览面板" width="100%" />
  </picture>
</div>

---

<a id="preview"></a>
## 界面预览

<table>
  <tr>
    <td width="64%" align="center" valign="top">
      <img src="../assets/screenshots/overview-light.png" alt="浅色主题总览" width="100%" /><br />
      <sub><strong>自适应浅色主题</strong> — 实时跟随 Antigravity 宿主深浅色</sub>
      <br /><br />
      <img src="../assets/screenshots/tools-storage-dark.png" alt="工具调用与本地存储" width="100%" /><br />
      <sub><strong>工具统计与本地存储</strong> — 工具调用排行与磁盘空间分析</sub>
    </td>
    <td width="36%" align="center" valign="top">
      <img src="../assets/screenshots/side-pane-dark.png" alt="侧边栏窄屏视图" width="100%" /><br />
      <sub><strong>右侧辅助栏（<code>aux_pane</code>）</strong> — 2×2 紧凑卡片与一键附带快照</sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>
## 核心功能

| | 功能模块 | 说明 |
| :-: | :--- | :--- |
| **📊** | **Token 与缓存遥测** | 按 `24h`、`7d`、`30d`、`all` 统计未缓存输入、缓存读取、输出 Token 及实时**缓存命中率 %**。 |
| **🧠** | **模型分布与费用估算** | 按模型展示调用轮次、Token 占比、缓存效率，以及可自由配置单价的预估费用（USD）。 |
| **🌿** | **会话与子 Agent 汇总** | 自动将子 Agent 消耗汇总至父会话，支持树状展开及逐轮下钻的 **Session Inspector**。 |
| **🧰** | **工具频率与磁盘占用** | 统计常用工具调用排行（`read_file`、`edit_file`、`run_command` 等）及 `~/.gemini/antigravity` 体积分布。 |
| **🎨** | **原生 Antigravity 体验** | 支持**左侧全屏栏**（`global`）与**右侧辅助栏**（`aux_pane`）双入口，自动同步深浅主题。 |
| **⚡** | **零原生编译依赖** | 基于 Node 内置只读 `node:sqlite` 与增量 `(mtime, size)` 文件缓存，刷新耗时低于 30ms。 |

---

<a id="quick-start"></a>
## 快速安装

**环境要求：** Antigravity Desktop · Node.js `>= 22.5` · macOS / Linux / WSL

### 1. 一句话提示词安装 *（推荐）*

复制以下提示词，直接发送给 **Antigravity Desktop**：

```text
请帮我安装 Antigravity Monitor MCP 插件（仓库：https://github.com/super-juejue/antigravity_monitor_mcp.git）：将其克隆到 ~/.gemini/config/plugins/antigravity-monitor，确认 Node.js >= 22.5，运行 `npm install && npm run build`，并刷新 `antigravity-monitor_monitor` MCP 服务，让我可以在侧边栏打开 Monitor。
```

### 2. 手动命令安装

```bash
mkdir -p ~/.gemini/config/plugins
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git ~/.gemini/config/plugins/antigravity-monitor
cd ~/.gemini/config/plugins/antigravity-monitor
npm install && npm run build
```

Antigravity Desktop 会自动扫描 `~/.gemini/config/plugins/` 下的插件，无需手动编辑任何配置文件。

<details>
<summary><strong>开发者安装方式（任意目录克隆 + 软链 / 拷贝）</strong></summary>

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install && npm run build

npm run install:plugin       # 软链到 ~/.gemini/config/plugins/antigravity-monitor
# 或
npm run install:plugin:copy  # 拷贝独立构建包
```

</details>

---

<a id="usage"></a>
## 使用方式

可通过以下任意入口打开 **Monitor**：

1. **左侧全局栏** — 点击 **Monitor** 进入全屏分析视图。
2. **右侧辅助栏** — 点击辅助栏 **`+`** 按钮选择 **Monitor**（支持点击 **Attach Snapshot** 将当前统计附到下一条消息）。
3. **直接对话提问** — 例如：*“打开最近 7 天的 Monitor 面板”* 或 *“我今天的缓存命中率是多少？”*

> **安装后没有立即显示？** 打开 **Settings → MCP Servers** 刷新 `antigravity-monitor_monitor`，或按 `Cmd + R` / `Ctrl + R` 重载窗口。

---

<a id="privacy"></a>
## 隐私安全

**100% 本地运行、零遥测上报、零外网请求。**

| 本地路径 | 访问模式 | 用途 |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | 只读 | 解析每轮 Token、模型、工具调用与报错 |
| `~/.gemini/antigravity/conversation_summaries.db` | 只读 | 读取会话标题、工作区、运行状态与父子 Agent 关系 |
| `~/.gemini/antigravity/*` | 只读 | 按需统计本地目录磁盘占用 |
| `${PLUGIN_DATA}/preferences.json` | 插件自有 | 持久化预算阈值、自动刷新与自定义模型单价 |

---

<a id="reference"></a>
## 参考文档

<details>
<summary><strong>MCP 工具与 UI 资源清单</strong></summary>

| 名称 | 可见范围 | 作用 |
| :--- | :--- | :--- |
| `ui://antigravity-monitor/dashboard.html` | UI Resource | 单文件 React 面板（`text/html;profile=mcp-app`） |
| `open_usage_monitor` | Model + App | 打开面板（注册 `aux_pane` 与 `global` 双入口） |
| `get_usage_summary` | Model | 返回文本与结构化摘要，支持对话直接问答 |
| `app_get_dashboard_data` | 仅 App | 获取按时间/工作区筛选后的全量指标与时序数据 |
| `app_get_session_detail` | 仅 App | 加载单会话逐轮 Token 趋势、工具与错误明细 |
| `app_get_storage_stats` | 仅 App | 扫描 `~/.gemini/antigravity` 本地磁盘体积 |
| `app_save_preferences` | 仅 App | 即时持久化用户偏好至 `${PLUGIN_DATA}` |

</details>

<details>
<summary><strong>更新与卸载</strong></summary>

#### 更新

```bash
cd ~/.gemini/config/plugins/antigravity-monitor
git pull && npm install && npm run build
```

完成后在 **Settings → MCP Servers** 中重启 `antigravity-monitor_monitor`。

#### 卸载

在 **Skills & Customizations → Monitor** 中关闭或卸载，或执行：

```bash
rm -rf ~/.gemini/config/plugins/antigravity-monitor
# 若使用开发者脚本安装：
npm run uninstall:plugin
```

</details>

<details>
<summary><strong>开发与排查</strong></summary>

```bash
npm run typecheck   # TypeScript 类型检查
npm test            # 单元测试与 MCP 协议集成测试
npm run build       # 构建 dist/index.html 与 dist/server.mjs
```

- **UI 热更新**：设置 `ANTIGRAVITY_MONITOR_HTML=/path/to/dist/index.html`，执行 `npm run build:app` 后重新打开面板即可生效。
- **自定义数据目录**：通过 `ANTIGRAVITY_DATA_DIR=/path/to/antigravity` 指定。
- **启动脚本自检**：运行 `bash ~/.gemini/config/plugins/antigravity-monitor/bin/antigravity-monitor --help`。

</details>

---

<div align="center">
  <sub>MIT License · Built with <a href="https://github.com/modelcontextprotocol/ext-apps">@modelcontextprotocol/ext-apps</a> &amp; <a href="https://github.com/modelcontextprotocol/typescript-sdk">@modelcontextprotocol/sdk</a></sub>
</div>
