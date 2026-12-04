#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const readline = require("readline");
const { spawnSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const envPath = path.join(rootDir, ".env");

function randomSecret(len = 48) {
  return crypto.randomBytes(len).toString("base64url").slice(0, len);
}

function parseEnv(content) {
  const map = {};
  for (const line of String(content || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return map;
}

function ask(rl, question, defaultVal = "") {
  return new Promise(resolve => {
    const suffix = defaultVal ? ` [${defaultVal}]` : "";
    rl.question(`${question}${suffix}: `, ans => {
      const val = String(ans || "").trim();
      resolve(val || defaultVal);
    });
  });
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log("\n========================================");
  console.log("   ArixVM Interactive Setup Wizard");
  console.log("========================================\n");

  const existing = fs.existsSync(envPath) ? parseEnv(fs.readFileSync(envPath, "utf8")) : {};

  const port = await ask(rl, "Panel Port", existing.PORT || "3001");
  const domain = await ask(rl, "Panel Domain (optional, e.g. panel.example.com)", existing.PANEL_DOMAIN || "");
  const cfToken = await ask(rl, "Cloudflare Tunnel Token (optional)", existing.CLOUDFLARE_TUNNEL_TOKEN || "");

  console.log("\n--- Administrator Account ---");
  const adminUser = await ask(rl, "Admin Username", "admin");
  const adminEmail = await ask(rl, "Admin Email", "admin@arixvm.local");
  const adminPass = await ask(rl, "Admin Password", "admin");
  rl.close();

  const isHttpsDomain = Boolean(domain && !domain.startsWith("http://"));
  const envObj = {
    PORT: port,
    HOST: existing.HOST || "0.0.0.0",
    NODE_ENV: existing.NODE_ENV || "production",
    DB_PATH: existing.DB_PATH || "./data/arixvm.sqlite",
    SESSION_SECRET: (existing.SESSION_SECRET && existing.SESSION_SECRET.length >= 32) ? existing.SESSION_SECRET : randomSecret(48),
    ENCRYPTION_KEY: (existing.ENCRYPTION_KEY && existing.ENCRYPTION_KEY.length >= 32) ? existing.ENCRYPTION_KEY : randomSecret(48),
    COOKIE_SECURE: isHttpsDomain ? "true" : (existing.COOKIE_SECURE || "false"),
    TRUST_PROXY: isHttpsDomain ? "1" : (existing.TRUST_PROXY || "0"),
    PANEL_DOMAIN: domain,
    CLOUDFLARE_TUNNEL_TOKEN: cfToken,
    DISCORD_2FA_ENABLED: existing.DISCORD_2FA_ENABLED || "false"
  };

  const envLines = Object.entries(envObj).map(([k, v]) => `${k}=${v}`);
  fs.writeFileSync(envPath, envLines.join("\n") + "\n", "utf8");
  console.log(`\n[OK] Saved configuration to ${envPath}`);

  console.log("[INFO] Seeding administrator account...");
  const res = spawnSync(
    process.execPath,
    [
      path.join(rootDir, "app.js"),
      "--create-admin",
      `--admin-user=${adminUser}`,
      `--admin-email=${adminEmail}`,
      `--admin-pass=${adminPass}`,
      "--setup-only"
    ],
    { cwd: rootDir, stdio: "inherit" }
  );

  if (res.status !== 0) {
    console.error("[ERROR] Failed to seed admin account.");
    process.exit(res.status || 1);
  }

  console.log("\n========================================");
  console.log("   ArixVM Setup Complete!");
  console.log("========================================");
  console.log(`Start panel: npm start`);
  console.log(`URL: http://localhost:${port}`);
  if (domain) console.log(`Domain: https://${domain.replace(/^https?:\/\//, "")}`);
  if (cfToken) console.log("Cloudflare Tunnel: Configured (starts automatically with npm start)");
  console.log(`Admin: ${adminUser} / ${adminPass}\n`);
}

main().catch(err => {
  console.error("Setup error:", err);
  process.exit(1);
});
