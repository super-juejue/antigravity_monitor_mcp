<div align="center">
  <img src="../assets/logo.png" alt="Antigravity Monitor MCP" width="120" height="120" />
  <h1>Antigravity Monitor MCP</h1>
  <p>
    <strong>Application MCP locale pour la télémétrie en temps réel d'Antigravity Desktop.</strong><br />
    Suivez les tokens, l'efficacité du cache, les modèles, les sous-agents, les appels d'outils et le stockage — 100 % en local.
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
    <strong>Français</strong> ·
    <a href="./README.ja.md">日本語</a> ·
    <a href="./README.ko.md">한국어</a>
  </p>

  <p>
    <a href="#quick-start">Démarrage rapide</a> ·
    <a href="#preview">Aperçu</a> ·
    <a href="#features">Fonctionnalités</a> ·
    <a href="#usage">Utilisation</a> ·
    <a href="#privacy">Confidentialité</a> ·
    <a href="#reference">Référence</a>
  </p>

  <br />

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/screenshots/overview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/screenshots/overview-light.png" />
    <img src="../assets/screenshots/overview-dark.png" alt="Tableau de bord Antigravity Monitor MCP" width="100%" />
  </picture>
</div>

---

<a id="preview"></a>
## Aperçu

<table>
  <tr>
    <td width="64%" align="center" valign="top">
      <img src="../assets/screenshots/overview-light.png" alt="Aperçu mode clair" width="100%" /><br />
      <sub><strong>Mode clair adaptatif</strong> — synchronisé en direct avec le thème Antigravity</sub>
      <br /><br />
      <img src="../assets/screenshots/tools-storage-dark.png" alt="Outils et stockage local" width="100%" /><br />
      <sub><strong>Outils &amp; Stockage local</strong> — fréquence des outils &amp; espace disque</sub>
    </td>
    <td width="36%" align="center" valign="top">
      <img src="../assets/screenshots/side-pane-dark.png" alt="Vue panneau latéral" width="100%" /><br />
      <sub><strong>Panneau latéral (<code>aux_pane</code>)</strong> — KPIs 2×2 compacts &amp; Attach Snapshot</sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>
## Fonctionnalités

| | Capacité | Détails |
| :-: | :--- | :--- |
| **📊** | **Télémétrie Tokens & Cache** | Entrées non cachées, lectures de cache, sorties et **taux de succès du cache (%)** sur `24h`, `7d`, `30d` et `all`. |
| **🧠** | **Modèles & Coûts estimés** | Nombre de tours, part de tokens, efficacité du cache et tarifs USD personnalisables par modèle. |
| **🌿** | **Sessions & Sous-agents** | Agrège les sous-agents dans la conversation parente avec arborescence dépliable et **Session Inspector**. |
| **🧰** | **Outils & Espace disque** | Classement des outils (`read_file`, `edit_file`, `run_command`, …) et empreinte disque de `~/.gemini/antigravity`. |
| **🎨** | **Interface native Antigravity** | Accessible depuis la **barre latérale gauche** (`global`) ou le **panneau auxiliaire** (`aux_pane`), thèmes clair/sombre automatiques. |
| **⚡** | **Zéro dépendance native** | `node:sqlite` intégré en lecture seule + cache incrémental `(mtime, size)` pour des actualisations quasi instantanées. |

---

<a id="quick-start"></a>
## Démarrage rapide

**Prérequis :** Antigravity Desktop · Node.js `>= 22.5` · macOS / Linux / WSL

### 1. Installation en un prompt *(Recommandé)*

Copiez et collez ce prompt dans **Antigravity Desktop** :

```text
Installe le plugin Antigravity Monitor MCP depuis https://github.com/super-juejue/antigravity_monitor_mcp.git : clone-le dans ~/.gemini/config/plugins/antigravity-monitor, vérifie que Node.js >= 22.5, exécute `npm install && npm run build`, puis rafraîchis le serveur MCP `antigravity-monitor_monitor` afin que je puisse ouvrir Monitor depuis la barre latérale.
```

### 2. Installation manuelle

```bash
mkdir -p ~/.gemini/config/plugins
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git ~/.gemini/config/plugins/antigravity-monitor
cd ~/.gemini/config/plugins/antigravity-monitor
npm install && npm run build
```

Antigravity Desktop détecte automatiquement les plugins dans `~/.gemini/config/plugins/` — aucune modification de fichier de configuration requise.

<details>
<summary><strong>Installation développeur (clonage libre + lien symbolique / copie)</strong></summary>

```bash
git clone https://github.com/super-juejue/antigravity_monitor_mcp.git
cd antigravity_monitor_mcp
npm install && npm run build

npm run install:plugin       # Lien symbolique vers ~/.gemini/config/plugins/antigravity-monitor
# ou
npm run install:plugin:copy  # Copie autonome du bundle
```

</details>

---

<a id="usage"></a>
## Utilisation

Ouvrez **Monitor** depuis l'un des trois points d'entrée natifs :

1. **Barre latérale gauche** — Cliquez sur **Monitor** pour la vue plein écran.
2. **Panneau auxiliaire** — Cliquez sur **`+`** puis sélectionnez **Monitor** *(inclut **Attach Snapshot** pour le chat)*.
3. **Chat** — Demandez simplement : *« Ouvre Monitor sur les 7 derniers jours »* ou *« Quel est mon taux de cache aujourd'hui ? »*

> **Pas encore visible ?** Ouvrez **Settings → MCP Servers**, redémarrez `antigravity-monitor_monitor` ou rechargez la fenêtre (`Cmd + R` / `Ctrl + R`).

---

<a id="privacy"></a>
## Confidentialité

**100 % local, aucune télémétrie, aucune requête réseau sortante.**

| Chemin local | Mode | Rôle |
| :--- | :--- | :--- |
| `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` | Lecture seule | Tokens, modèles, appels d'outils et erreurs |
| `~/.gemini/antigravity/conversation_summaries.db` | Lecture seule | Titres, espaces de travail, statut actif, sous-agents |
| `~/.gemini/antigravity/*` | Lecture seule | Analyse de l'espace disque à la demande |
| `${PLUGIN_DATA}/preferences.json` | Propre au plugin | Budgets, actualisation auto, tarifs personnalisés |

---

<a id="reference"></a>
## Référence

<details>
<summary><strong>Outils MCP &amp; Ressource UI</strong></summary>

| Nom | Visibilité | Rôle |
| :--- | :--- | :--- |
| `ui://antigravity-monitor/dashboard.html` | Ressource UI | Bundle React mono-fichier (`text/html;profile=mcp-app`) |
| `open_usage_monitor` | Model + App | Ouvre le tableau de bord (`aux_pane` &amp; `global`) |
| `get_usage_summary` | Model | Résumé texte + JSON pour les questions rapides en chat |
| `app_get_dashboard_data` | App uniquement | Séries temporelles, modèles, workspaces, sessions, outils |
| `app_get_session_detail` | App uniquement | Progression tour par tour, outils et erreurs d'une session |
| `app_get_storage_stats` | App uniquement | Scan disque de `~/.gemini/antigravity` |
| `app_save_preferences` | App uniquement | Sauvegarde immédiate des préférences dans `${PLUGIN_DATA}` |

</details>

<details>
<summary><strong>Mise à jour &amp; Désinstallation</strong></summary>

#### Mise à jour

```bash
cd ~/.gemini/config/plugins/antigravity-monitor
git pull && npm install && npm run build
```

Puis redémarrez `antigravity-monitor_monitor` dans **Settings → MCP Servers**.

#### Désinstallation

Désactivez/désinstallez depuis **Skills & Customizations → Monitor**, ou exécutez :

```bash
rm -rf ~/.gemini/config/plugins/antigravity-monitor
# Ou en installation développeur :
npm run uninstall:plugin
```

</details>

<details>
<summary><strong>Développement &amp; Dépannage</strong></summary>

```bash
npm run typecheck   # Vérification TypeScript
npm test            # Tests unitaires et d'intégration MCP
npm run build       # Génère dist/index.html et dist/server.mjs
```

- **Rechargement UI rapide** : définissez `ANTIGRAVITY_MONITOR_HTML=/chemin/vers/dist/index.html`, lancez `npm run build:app` puis rouvrez la vue.
- **Chemin de données personnalisé** : définissez `ANTIGRAVITY_DATA_DIR=/chemin/vers/antigravity`.
- **Vérification du lanceur** : `bash ~/.gemini/config/plugins/antigravity-monitor/bin/antigravity-monitor --help`.

</details>

---

<div align="center">
  <sub>MIT License · Built with <a href="https://github.com/modelcontextprotocol/ext-apps">@modelcontextprotocol/ext-apps</a> &amp; <a href="https://github.com/modelcontextprotocol/typescript-sdk">@modelcontextprotocol/sdk</a></sub>
</div>
