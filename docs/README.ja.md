<div align="center">
  <img src="../assets/logo.png" alt="Antigravity Monitor MCP" width="120" height="120" />
  <h1>Antigravity Monitor MCP</h1>
  <p>
    <strong>Antigravity Desktop 向けの完全ローカル動作・リアルタイム利用状況モニター MCP App。</strong><br />
    トークン消費量、キャッシュヒット率、モデル別内訳、サブエージェント集計、ツール実行回数、ローカルストレージを可視化します。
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
    <a href="./README.de.md">Deutsch</a> ·
    <a href="./README.fr.md">Français</a> ·
    <strong>日本語</strong> ·
    <a href="./README.ko.md">한국어</a>
  </p>

  <p>
    <a href="#quick-start">クイックスタート</a> ·
    <a href="#preview">プレビュー</a> ·
    <a href="#features">主な機能</a> ·
    <a href="#usage">使い方</a> ·
    <a href="#privacy">プライバシー</a> ·
    <a href="#reference">リファレンス</a>
  </p>

  <br />

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/screenshots/overview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/screenshots/overview-light.png" />
    <img src="../assets/screenshots/overview-dark.png" alt="Antigravity Monitor MCP ダッシュボード" width="100%" />
  </picture>
</div>

---

<a id="preview"></a>
## プレビュー

<table>
  <tr>
    <td width="64%" align="center" valign="top">
      <img src="../assets/screenshots/overview-light.png" alt="ライトモード概要" width="100%" /><br />
      <sub><strong>ライトモード自動対応</strong> — Antigravity のテーマにリアルタイム同期</sub>
      <br /><br />
      <img src="../assets/screenshots/tools-storage-dark.png" alt="ツールとローカルストレージ" width="100%" /><br />
      <sub><strong>ツール＆ストレージ</strong> — ツール実行ランキングとディスク使用量</sub>
    </td>
    <td width="36%" align="center" valign="top">
      <img src="../assets/screenshots/side-pane-dark.png" alt="サイドペイン表示" width="100%" /><br />
      <sub><strong>サイドペイン（<code>aux_pane</code>）</strong> — 2×2 KPI と Attach Snapshot</sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>
## 主な機能

| | 機能 | 詳細 |
| :-: | :--- | :--- |
| **📊** | **トークン＆キャッシュ計測** | `24h` / `7d` / `30d` / `all` ごとに非キャッシュ入力・キャッシュ読込・出力トークンと**キャッシュヒット率 %** を集計。 |
| **🧠** | **モデル別分析＆コスト試算** | モデルごとのターン数、シェア、キャッシュ効率、カスタマイズ可能な USD 推定コストを表示。 |
| **🌿** | **セッション＆サブエージェント** | サブエージェント消費量を親セッションに自動合算。ツリー展開やターン別 **Session Inspector** を搭載。 |
| **🧰** | **ツール頻度＆ディスク容量** | よく使うツール（`read_file`、`edit_file`、`run_command` など）と `~/.gemini/antigravity` 容量を可視化。 |
| **🎨** | **ネイティブ UI＆テーマ連動** | **左サイドバー**（`global`）と**右サイドペイン**（`aux_pane`）に対応し、ライト／ダークテーマを自動追従。 |
| **⚡** | **ネイティブ拡張不要** | Node.js 標準の読み取り専用 `node:sqlite` と差分 `(mtime, size)` キャッシュで高速リフレッシュ。 |

---

<a id="quick-start"></a>
## クイックスタート

**動作要件:** Antigravity Desktop · Node.js `>= 22.5` · macOS / Linux / WSL

### 1. ワンプロンプト導入 *（推奨）*

以下のプロンプトをコピーして **Antigravity Desktop** のチャットに貼り付けてください：

```text
https://github.com/super-juejue/antigravity_monitor_mcp.git から Antigravity Monitor MCP プラグインをインストールしてください。~/.gemini/config/plugins/antigravity-monitor にクローンし、Node.js >= 22.5 を確認した上で `npm install && npm run build` を実行し、`antigravity-monitor_monitor` MCP サーバーをリフレッシュしてサイドバーから Monitor を開けるようにしてください。
```

### 2. 手動インストール

```bash
mkdir -p ~/.gemini/config/plugins
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git ~/.gemini/config/plugins/antigravity-monitor
cd ~/.gemini/config/plugins/antigravity-monitor
npm install && npm run build
```

Antigravity Desktop は `~/.gemini/config/plugins/` 配下のプラグインを自動検出するため、設定ファイルの手動編集は不要です。

<details>
<summary><strong>開発者向けインストール（任意のフォルダ＋シンボリックリンク／コピー）</strong></summary>

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install && npm run build

npm run install:plugin       # ~/.gemini/config/plugins/antigravity-monitor へシンボリックリンク
# または
npm run install:plugin:copy  # 独立バンドルとしてコピー
```

</details>

---

<a id="usage"></a>
## 使い方

次の 3 つの方法から **Monitor** を開けます：

1. **左サイドバー** — **Monitor** をクリックしてフルページ表示。
2. **右サイドペイン** — **`+`** メニューから **Monitor** を選択 *（チャットへの **Attach Snapshot** に対応）*。
3. **チャットから呼び出し** — *「直近7日間の Monitor を開いて」* や *「今日のキャッシュヒット率は？」* と話しかけるだけ。

> **すぐに表示されない場合：** **Settings → MCP Servers** から `antigravity-monitor_monitor` を再起動するか、ウィンドウを再読み込み（`Cmd + R` / `Ctrl + R`）してください。

---

<a id="privacy"></a>
## プライバシー

**100% ローカル処理・外部通信ゼロ・読み取り専用アクセス。**

| ローカルパス | アクセス | 用途 |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | 読み取り専用 | トークン、モデル、ツール呼び出し、エラー集計 |
| `~/.gemini/antigravity/conversation_summaries.db` | 読み取り専用 | セッション名、ワークスペース、実行状態、親子関係 |
| `~/.gemini/antigravity/*` | 読み取り専用 | ローカルストレージ容量スキャン |
| `${PLUGIN_DATA}/preferences.json` | プラグイン専用 | 予算しきい値、自動更新、モデル単価設定 |

---

<a id="reference"></a>
## リファレンス

<details>
<summary><strong>MCP ツール＆UI リソース一覧</strong></summary>

| 名前 | 可視性 | 役割 |
| :--- | :--- | :--- |
| `ui://antigravity-monitor/dashboard.html` | UI リソース | 単一ファイル React バンドル（`text/html;profile=mcp-app`） |
| `open_usage_monitor` | Model + App | ダッシュボードを起動（`aux_pane` / `global`） |
| `get_usage_summary` | Model | チャット回答向けのテキスト＋構造化サマリーを返却 |
| `app_get_dashboard_data` | App 専用 | 期間・ワークスペースで絞り込んだ集計データ取得 |
| `app_get_session_detail` | App 専用 | 単一セッションのターン別推移・ツール・エラー取得 |
| `app_get_storage_stats` | App 専用 | `~/.gemini/antigravity` のディスク使用量スキャン |
| `app_save_preferences` | App 専用 | `${PLUGIN_DATA}` へ設定を即時保存 |

</details>

<details>
<summary><strong>アップデート＆アンインストール</strong></summary>

#### アップデート

```bash
cd ~/.gemini/config/plugins/antigravity-monitor
git pull && npm install && npm run build
```

その後 **Settings → MCP Servers** から `antigravity-monitor_monitor` を再起動してください。

#### アンインストール

**Skills & Customizations → Monitor** から無効化／削除するか、以下を実行します：

```bash
rm -rf ~/.gemini/config/plugins/antigravity-monitor
# 開発者スクリプトで導入した場合：
npm run uninstall:plugin
```

</details>

<details>
<summary><strong>開発＆トラブルシューティング</strong></summary>

```bash
npm run typecheck   # TypeScript 型チェック
npm test            # ユニット＆MCP 統合テスト
npm run build       # dist/index.html と dist/server.mjs をビルド
```

- **UI ホットリロード**：`ANTIGRAVITY_MONITOR_HTML=/path/to/dist/index.html` を設定し、`npm run build:app` 後にビューを開き直します。
- **データディレクトリ変更**：`ANTIGRAVITY_DATA_DIR=/path/to/antigravity` を指定します。
- **起動チェック**：`bash ~/.gemini/config/plugins/antigravity-monitor/bin/antigravity-monitor --help`。

</details>

---

<div align="center">
  <sub>MIT License · Built with <a href="https://github.com/modelcontextprotocol/ext-apps">@modelcontextprotocol/ext-apps</a> &amp; <a href="https://github.com/modelcontextprotocol/typescript-sdk">@modelcontextprotocol/sdk</a></sub>
</div>
