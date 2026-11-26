import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const pluginsRoot = path.join(os.homedir(), ".gemini", "config", "plugins");
const targetPath = path.join(pluginsRoot, "antigravity-monitor");

const args = new Set(process.argv.slice(2));
const isUninstall = args.has("--uninstall");
const isCopyMode = args.has("--copy");

function assertBuilt() {
  const required = [
    path.join(repoRoot, "dist", "server.mjs"),
    path.join(repoRoot, "dist", "index.html"),
  ];
  for (const file of required) {
    if (!fs.existsSync(file)) {
      throw new Error(
        `Missing build output at ${file}. Run "npm run build" before installing the plugin.`,
      );
    }
  }
}

if (isUninstall) {
  if (!fs.existsSync(targetPath) && !fs.lstatSync(targetPath, { throwIfNoEntry: false })) {
    console.log(`Plugin not installed at ${targetPath}.`);
    process.exit(0);
  }
  const stat = fs.lstatSync(targetPath);
  if (stat.isSymbolicLink()) {
    fs.unlinkSync(targetPath);
    console.log(`Removed plugin symlink: ${targetPath}`);
  } else {
    fs.rmSync(targetPath, { recursive: true, force: true });
    console.log(`Removed plugin directory: ${targetPath}`);
  }
  process.exit(0);
}

assertBuilt();
fs.mkdirSync(pluginsRoot, { recursive: true });

if (path.resolve(repoRoot) === path.resolve(targetPath)) {
  console.log(`Repository is already located directly at ${targetPath}. Ready to use!`);
  process.exit(0);
}

const existing = fs.lstatSync(targetPath, { throwIfNoEntry: false });
if (existing) {
  if (existing.isSymbolicLink()) {
    fs.unlinkSync(targetPath);
  } else if (isCopyMode) {
    fs.rmSync(targetPath, { recursive: true, force: true });
  } else {
    throw new Error(
      `Refusing to overwrite non-symlink directory at ${targetPath}. Remove it manually or re-run with --copy.`,
    );
  }
}

if (isCopyMode) {
  fs.mkdirSync(targetPath, { recursive: true });
  const itemsToCopy = [
    "plugin.json",
    "mcp_config.json",
    "README.md",
    "LICENSE",
    "assets",
    "bin",
    "dist",
    "skills",
  ];
  for (const item of itemsToCopy) {
    const src = path.join(repoRoot, item);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(targetPath, item), { recursive: true });
    }
  }
  console.log(`Copied standalone plugin bundle to ${targetPath}`);
} else {
  fs.symlinkSync(repoRoot, targetPath, "dir");
  console.log(`Linked plugin: ${targetPath} -> ${repoRoot}`);
}
