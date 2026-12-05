#!/usr/bin/env node
const path = require("path");
const { spawnSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const cmd = process.argv[2] || "start";
const rest = process.argv.slice(3);

if (cmd === "--help" || cmd === "-h" || cmd === "help") {
  console.log(`
ArixVM — Proxmox VE VPS & Container Management Panel

Usage:
  arixvm [command]

Commands:
  start       Start the ArixVM panel server (default)
  setup       Run the interactive terminal setup wizard
  update      Check for updates and update ArixVM
  --version   Print version
  --help      Show this help message
`);
  process.exit(0);
}

if (cmd === "--version" || cmd === "-v") {
  const pkg = require(path.join(rootDir, "package.json"));
  console.log(`arixvm v${pkg.version}`);
  process.exit(0);
}

const scriptMap = {
  start: path.join(rootDir, "app.js"),
  setup: path.join(rootDir, "scripts", "setup.js"),
  update: path.join(rootDir, "scripts", "update.js")
};

const target = scriptMap[cmd] || scriptMap.start;
const args = scriptMap[cmd] ? [target, ...rest] : [target, cmd, ...rest];

const res = spawnSync(process.execPath, args, {
  cwd: process.cwd(),
  stdio: "inherit"
});

process.exit(res.status ?? 0);
