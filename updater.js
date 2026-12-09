#!/usr/bin/env node
/**
 * ArixVM Auto-Updater (for Pterodactyl / Pelican / Docker / Node.js hosts)
 * Run before app.js on every restart:
 *   node /home/container/updater.js && node /home/container/app.js
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const rootDir = __dirname;
const REPO = "muditkumarprajapati/ArixVM";
const BRANCH = "main";
const PRESERVE = new Set([".env", "data", "node_modules", ".git", "cloudflared-linux-amd64", "cloudflared.exe", "cloudflare.js"]);

function getLocalVersion() {
  try {
    return String(JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8")).version || "0.0.0").trim();
  } catch {
    return "0.0.0";
  }
}

function isNewerSemver(remote, local) {
  const a = String(remote || "0.0.0").replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
  const b = String(local || "0.0.0").replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

function copyDirPreserve(src, dest, updatedList, rel = "") {
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (!rel && PRESERVE.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      copyDirPreserve(s, d, updatedList, relPath);
    } else {
      fs.copyFileSync(s, d);
      updatedList.push(relPath);
    }
  }
}

async function main() {
  const force = process.argv.includes("--force");
  const localVer = getLocalVersion();
  console.log(`[ArixVM Updater] Checking for updates (current: v${localVer})...`);

  let remotePkg;
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/package.json`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    remotePkg = await res.json();
  } catch (err) {
    console.warn(`[ArixVM Updater] Could not reach GitHub (${err.message}). Continuing with v${localVer}.`);
    return;
  }

  const remoteVer = String(remotePkg.version || localVer).trim();
  if (!force && !isNewerSemver(remoteVer, localVer)) {
    console.log(`[ArixVM Updater] Already up-to-date (v${localVer}).`);
    return;
  }

  console.log(`[ArixVM Updater] Updating ArixVM: v${localVer} -> v${remoteVer}`);

  // Print latest release notes if available
  try {
    const relRes = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { "User-Agent": "ArixVM-Updater" },
      signal: AbortSignal.timeout(5000)
    });
    if (relRes.ok) {
      const rel = await relRes.json();
      if (rel && rel.body) {
        console.log("\n--- What's New ---");
        console.log(String(rel.body).trim());
        console.log("------------------\n");
      }
    }
  } catch {}

  // Backup .env and data/arixvm.sqlite
  const backupDir = path.join(rootDir, "data", `backup-${Date.now()}`);
  fs.mkdirSync(backupDir, { recursive: true });
  if (fs.existsSync(path.join(rootDir, ".env"))) {
    fs.copyFileSync(path.join(rootDir, ".env"), path.join(backupDir, ".env"));
  }
  if (fs.existsSync(path.join(rootDir, "data", "arixvm.sqlite"))) {
    fs.copyFileSync(path.join(rootDir, "data", "arixvm.sqlite"), path.join(backupDir, "arixvm.sqlite"));
  }
  console.log(`[ArixVM Updater] Backup saved to ${backupDir}`);

  // Download and extract latest ZIP
  const zipPath = path.join(rootDir, "data", "arixvm-autoupdate.zip");
  const extractDir = path.join(rootDir, "data", "arixvm-autoupdate-extract");
  fs.rmSync(extractDir, { recursive: true, force: true });

  const zipRes = await fetch(`https://github.com/${REPO}/archive/refs/heads/${BRANCH}.zip`, { signal: AbortSignal.timeout(30000) });
  if (!zipRes.ok) throw new Error(`Failed to download ZIP: HTTP ${zipRes.status}`);
  fs.writeFileSync(zipPath, Buffer.from(await zipRes.arrayBuffer()));

  if (process.platform === "win32") {
    execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`, { stdio: "ignore" });
  } else {
    execSync(`unzip -q -o "${zipPath}" -d "${extractDir}"`, { stdio: "ignore" });
  }

  const inner = fs.readdirSync(extractDir, { withFileTypes: true }).find(d => d.isDirectory());
  if (!inner) throw new Error("Extracted archive was empty.");

  const updatedFiles = [];
  copyDirPreserve(path.join(extractDir, inner.name), rootDir, updatedFiles);
  fs.rmSync(zipPath, { force: true });
  fs.rmSync(extractDir, { recursive: true, force: true });

  console.log(`[ArixVM Updater] Updated ${updatedFiles.length} file(s) to v${remoteVer} (.env and data/ preserved).`);
}

main().catch(err => {
  console.warn(`[ArixVM Updater] Update skipped due to error: ${err.message}`);
});
