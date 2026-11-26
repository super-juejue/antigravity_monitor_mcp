import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const pluginsRoot = path.join(os.homedir(), ".gemini", "config", "plugins");
const targetLink = path.join(pluginsRoot, "antigravity-monitor");

fs.mkdirSync(pluginsRoot, { recursive: true });

if (fs.existsSync(targetLink)) {
  const stat = fs.lstatSync(targetLink);
  if (stat.isSymbolicLink()) {
    fs.unlinkSync(targetLink);
  } else {
    throw new Error(
      `Refusing to overwrite non-symlink directory at ${targetLink}. Remove it manually if you want to link this repo.`,
    );
  }
}

fs.symlinkSync(repoRoot, targetLink, "dir");
console.log(`Linked plugin: ${targetLink} -> ${repoRoot}`);
