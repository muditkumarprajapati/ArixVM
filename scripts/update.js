#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const axios = require("axios");
const { execSync, spawnSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const REPO = "muditkumarprajapati/ArixVM";
const BRANCH = "main";

function getLocalVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8")).version || "1.0.0";
  } catch {
    return "1.0.0";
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

function copyDirPreserve(src, dest) {
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if ([".env", "data", "node_modules", ".git"].includes(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      copyDirPreserve(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

async function confirm(question) {
  if (process.argv.includes("--yes") || process.argv.includes("-y")) return true;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(`${question} [Y/n]: `, ans => {
      rl.close();
      const v = String(ans || "y").trim().toLowerCase();
      resolve(v === "" || v === "y" || v === "yes");
    });
  });
}

async function main() {
  const force = process.argv.includes("--force");
  const localVer = getLocalVersion();
  console.log(`\n[ArixVM Updater] Current version: v${localVer}`);
  console.log("[ArixVM Updater] Checking GitHub for updates...");

  let remoteVer = localVer;
  try {
    const resp = await axios.get(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/package.json`, { timeout: 6000 });
    remoteVer = String(resp.data?.version || localVer).trim();
  } catch (err) {
    console.error("[ArixVM Updater] Could not reach GitHub:", err.message);
    process.exit(1);
  }

  const outdated = isNewerSemver(remoteVer, localVer);
  if (!outdated && !force) {
    console.log(`[ArixVM Updater] You are already on the latest version (v${localVer}).`);
    console.log(`Run with --force to reinstall anyway.\n`);
    return;
  }

  console.log(`[ArixVM Updater] Update available: v${localVer} -> v${remoteVer}`);
  const ok = await confirm(`Update ArixVM to v${remoteVer}? (.env and data/ will be preserved)`);
  if (!ok) {
    console.log("Update cancelled.");
    return;
  }

  // Backup .env and data/
  const backupDir = path.join(rootDir, "data", `backup-${Date.now()}`);
  fs.mkdirSync(backupDir, { recursive: true });
  if (fs.existsSync(path.join(rootDir, ".env"))) {
    fs.copyFileSync(path.join(rootDir, ".env"), path.join(backupDir, ".env"));
  }
  if (fs.existsSync(path.join(rootDir, "data", "arixvm.sqlite"))) {
    fs.copyFileSync(path.join(rootDir, "data", "arixvm.sqlite"), path.join(backupDir, "arixvm.sqlite"));
  }
  console.log(`[ArixVM Updater] Backup created at ${backupDir}`);

  if (fs.existsSync(path.join(rootDir, ".git"))) {
    console.log("[ArixVM Updater] Pulling latest changes via git...");
    execSync(`git fetch origin ${BRANCH} && git reset --hard origin/${BRANCH}`, { cwd: rootDir, stdio: "inherit" });
  } else {
    console.log("[ArixVM Updater] Downloading latest release ZIP from GitHub...");
    const zipPath = path.join(rootDir, "data", "arixvm-update.zip");
    const extractDir = path.join(rootDir, "data", "arixvm-extract");
    fs.rmSync(extractDir, { recursive: true, force: true });

    const zipRes = await axios.get(`https://github.com/${REPO}/archive/refs/heads/${BRANCH}.zip`, { responseType: "arraybuffer", timeout: 30000 });
    fs.writeFileSync(zipPath, Buffer.from(zipRes.data));

    if (process.platform === "win32") {
      execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`, { stdio: "inherit" });
    } else {
      execSync(`unzip -q -o "${zipPath}" -d "${extractDir}"`, { stdio: "inherit" });
    }

    const innerDirs = fs.readdirSync(extractDir, { withFileTypes: true }).filter(d => d.isDirectory());
    if (!innerDirs.length) throw new Error("Extracted ZIP archive was empty.");
    copyDirPreserve(path.join(extractDir, innerDirs[0].name), rootDir);
    fs.rmSync(zipPath, { force: true });
    fs.rmSync(extractDir, { recursive: true, force: true });
  }

  console.log("[ArixVM Updater] Installing dependencies...");
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  spawnSync(npmCmd, ["install", "--omit=dev"], { cwd: rootDir, stdio: "inherit" });

  console.log(`\n[OK] ArixVM updated to v${getLocalVersion()}! Please restart your server (npm start or systemctl restart arixvm).\n`);
}

main().catch(err => {
  console.error("[ArixVM Updater] Error:", err.message);
  process.exit(1);
});
