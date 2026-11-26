<div align="center">
  <img src="../assets/logo.png" alt="Antigravity Monitor MCP" width="120" height="120" />
  <h1>Antigravity Monitor MCP</h1>
  <p>
    <strong>Antigravity Desktop을 위한 로컬 우선 실시간 사용량 모니터링 MCP App.</strong><br />
    토큰 사용량, 캐시 적중률, 모델별 분포, 서브에이전트 합산, 도구 호출 빈도, 로컬 저장 공간을 100% 온디바이스로 추적합니다.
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
    <a href="./README.ja.md">日本語</a> ·
    <strong>한국어</strong>
  </p>

  <p>
    <a href="#quick-start">빠른 시작</a> ·
    <a href="#preview">미리보기</a> ·
    <a href="#features">주요 기능</a> ·
    <a href="#usage">사용 방법</a> ·
    <a href="#privacy">개인정보 보호</a> ·
    <a href="#reference">참고 문서</a>
  </p>

  <br />

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/screenshots/overview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/screenshots/overview-light.png" />
    <img src="../assets/screenshots/overview-dark.png" alt="Antigravity Monitor MCP 대시보드" width="100%" />
  </picture>
</div>

---

<a id="preview"></a>
## 미리보기

<table>
  <tr>
    <td width="64%" align="center" valign="top">
      <img src="../assets/screenshots/overview-light.png" alt="라이트 모드 개요" width="100%" /><br />
      <sub><strong>적응형 라이트 모드</strong> — Antigravity 호스트 테마와 실시간 동기화</sub>
      <br /><br />
      <img src="../assets/screenshots/tools-storage-dark.png" alt="도구 및 로컬 저장 공간" width="100%" /><br />
      <sub><strong>도구 &amp; 로컬 저장 공간</strong> — 도구 호출 순위 및 디스크 사용량</sub>
    </td>
    <td width="36%" align="center" valign="top">
      <img src="../assets/screenshots/side-pane-dark.png" alt="사이드 패널 뷰" width="100%" /><br />
      <sub><strong>보조 사이드 패널 (<code>aux_pane</code>)</strong> — 2×2 KPI 및 Attach Snapshot</sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>
## 주요 기능

| | 기능 | 상세 내용 |
| :-: | :--- | :--- |
| **📊** | **토큰 및 캐시 텔레메트리** | `24h`, `7d`, `30d`, `all` 기간별 비캐시 입력, 캐시 읽기, 출력 토큰과 실시간 **캐시 적중률 %** 추적. |
| **🧠** | **모델 분석 및 예상 비용** | 모델별 턴 수, 점유율, 캐시 효율 및 사용자 정의 가능한 USD 추정 비용 제공. |
| **🌿** | **세션 및 서브에이전트 합산** | 하위 서브에이전트 사용량을 상위 세션에 합산하며 트리 확장 및 턴별 **Session Inspector** 지원. |
| **🧰** | **도구 호출 및 디스크 분석** | 주요 도구 호출 순위(`read_file`, `edit_file`, `run_command` 등)와 `~/.gemini/antigravity` 디스크 점유율 확인. |
| **🎨** | **네이티브 Antigravity UI** | **왼쪽 사이드바**(`global`)와 **오른쪽 사이드 패널**(`aux_pane`) 지원, 라이트/다크 테마 자동 동기화. |
| **⚡** | **네이티브 빌드 불필요** | Node.js 내장 읽기 전용 `node:sqlite`와 증분 `(mtime, size)` 캐시로 빠른 새로고침 제공. |

---

<a id="quick-start"></a>
## 빠른 시작

**요구 사항:** Antigravity Desktop · Node.js `>= 22.5` · macOS / Linux / WSL

### 1. 원프롬프트 설치 *(권장)*

아래 프롬프트를 복사해 **Antigravity Desktop** 채팅창에 붙여넣으세요:

```text
https://github.com/super-juejue/antigravity_monitor_mcp.git 에서 Antigravity Monitor MCP 플러그인을 설치해 주세요. ~/.gemini/config/plugins/antigravity-monitor 경로로 클론하고, Node.js >= 22.5 버전을 확인한 뒤 `npm install && npm run build`를 실행하고, 사이드바에서 Monitor를 열 수 있도록 `antigravity-monitor_monitor` MCP 서버를 새로고침해 주세요.
```

### 2. 수동 설치

```bash
mkdir -p ~/.gemini/config/plugins
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git ~/.gemini/config/plugins/antigravity-monitor
cd ~/.gemini/config/plugins/antigravity-monitor
npm install && npm run build
```

Antigravity Desktop은 `~/.gemini/config/plugins/` 아래 플러그인을 자동으로 인식하므로 별도의 설정 파일 수정이 필요 없습니다.

<details>
<summary><strong>개발자 설치 (원하는 디렉터리 클론 + 심볼릭 링크 / 복사)</strong></summary>

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install && npm run build

npm run install:plugin       # ~/.gemini/config/plugins/antigravity-monitor 심볼릭 링크
# 또는
npm run install:plugin:copy  # 독립 번들 복사
```

</details>

---

<a id="usage"></a>
## 사용 방법

세 가지 기본 진입점으로 **Monitor**를 열 수 있습니다:

1. **왼쪽 사이드바** — **Monitor**를 클릭해 전체 화면 대시보드 열기.
2. **오른쪽 보조 패널** — **`+`** 메뉴에서 **Monitor** 선택 *(채팅용 **Attach Snapshot** 지원)*.
3. **채팅 질문** — *"최근 7일간 Monitor 열어줘"* 또는 *"오늘 캐시 적중률이 몇 퍼센트야?"* 처럼 자연스럽게 요청.

> **바로 보이지 않는다면?** **Settings → MCP Servers**에서 `antigravity-monitor_monitor`를 새로고침하거나 창을 다시 불러오세요(`Cmd + R` / `Ctrl + R`).

---

<a id="privacy"></a>
## 개인정보 보호

**100% 로컬 처리, 외부 전송 없음, 읽기 전용 데이터 수집.**

| 로컬 경로 | 모드 | 용도 |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | 읽기 전용 | 토큰, 모델, 도구 호출, 오류 로그 분석 |
| `~/.gemini/antigravity/conversation_summaries.db` | 읽기 전용 | 세션 제목, 워크스페이스, 실행 상태, 서브에이전트 연결 |
| `~/.gemini/antigravity/*` | 읽기 전용 | 요청 시 로컬 디렉터리 용량 스캔 |
| `${PLUGIN_DATA}/preferences.json` | 플러그인 전용 | 예산 한도, 자동 새로고침, 사용자 정의 모델 단가 |

---

<a id="reference"></a>
## 참고 문서

<details>
<summary><strong>MCP 도구 및 UI 리소스</strong></summary>

| 이름 | 공개 범위 | 역할 |
| :--- | :--- | :--- |
| `ui://antigravity-monitor/dashboard.html` | UI 리소스 | 단일 파일 React 번들 (`text/html;profile=mcp-app`) |
| `open_usage_monitor` | Model + App | 대시보드 실행 (`aux_pane` &amp; `global`) |
| `get_usage_summary` | Model | 빠른 채팅 질의응답용 텍스트 + 구조화 요약 |
| `app_get_dashboard_data` | App 전용 | 필터링된 시계열, 모델, 워크스페이스, 세션, 도구 데이터 |
| `app_get_session_detail` | App 전용 | 단일 세션의 턴별 추이, 도구, 오류 상세 조회 |
| `app_get_storage_stats` | App 전용 | `~/.gemini/antigravity` 디스크 용량 스캔 |
| `app_save_preferences` | App 전용 | `${PLUGIN_DATA}`에 사용자 설정 즉시 저장 |

</details>

<details>
<summary><strong>업데이트 및 제거</strong></summary>

#### 업데이트

```bash
cd ~/.gemini/config/plugins/antigravity-monitor
git pull && npm install && npm run build
```

이후 **Settings → MCP Servers**에서 `antigravity-monitor_monitor`를 재시작하세요.

#### 제거

**Skills & Customizations → Monitor**에서 비활성화/제거하거나 다음 명령을 실행하세요:

```bash
rm -rf ~/.gemini/config/plugins/antigravity-monitor
# 개발자 스크립트로 설치한 경우:
npm run uninstall:plugin
```

</details>

<details>
<summary><strong>개발 및 문제 해결</strong></summary>

```bash
npm run typecheck   # TypeScript 타입 검사
npm test            # 단위 테스트 및 MCP 프로토콜 통합 테스트
npm run build       # dist/index.html 및 dist/server.mjs 빌드
```

- **UI 핫 리로드**: `ANTIGRAVITY_MONITOR_HTML=/path/to/dist/index.html` 설정 후 `npm run build:app` 실행 및 뷰 다시 열기.
- **사용자 지정 데이터 경로**: `ANTIGRAVITY_DATA_DIR=/path/to/antigravity` 설정.
- **런처 자체 점검**: `bash ~/.gemini/config/plugins/antigravity-monitor/bin/antigravity-monitor --help`.

</details>

---

<div align="center">
  <sub>MIT License · Built with <a href="https://github.com/modelcontextprotocol/ext-apps">@modelcontextprotocol/ext-apps</a> &amp; <a href="https://github.com/modelcontextprotocol/typescript-sdk">@modelcontextprotocol/sdk</a></sub>
</div>
