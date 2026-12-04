# ArixVM — Proxmox VPS Management Panel

A modern, self-hosted **Proxmox VE** virtual machine and LXC container management panel built with **Node.js, Express, SQLite, and Socket.IO**.

---

## Features

- **Multi-Node Cluster Management**: Connect and monitor multiple Proxmox VE nodes with encrypted API credentials.
- **Full QEMU/KVM & LXC Lifecycle**: Start, stop, shutdown, reboot, reset, clone, resize disks, edit specs, and reinstall OS.
- **Interactive Web Console**: Built-in xterm.js terminal proxy over WebSockets.
- **User Discord Webhooks**: Users can connect Discord webhooks and view start/stop, OS reinstall, and expiry notifications.
- **Dedicated IP Pools & Expiration Lifecycle**: Automated IPv4/IPv6 pool assignment and scheduled expiration/suspension.
- **REST API & Scoped API Keys**: AES-256-GCM encrypted API keys (`arixvm_live_...`) with granular scopes and CIDR whitelisting.
- **Built-in Cloudflare Tunnel & Auto-Update Checker**: Configure `CLOUDFLARE_TUNNEL_TOKEN` in `.env` and receive automatic outdated-panel alerts.

---

## Installation

### Method 1: Download ZIP / Direct Node.js Server

1. [Download the latest ZIP](https://github.com/muditkumarprajapati/ArixVM/archive/refs/heads/main.zip) (or `git clone https://github.com/muditkumarprajapati/ArixVM.git`) and extract it.
2. Install dependencies and run the interactive terminal setup wizard (configures Port, Domain, optional Cloudflare Tunnel Token, `.env`, and Admin account):

```bash
npm install --omit=dev
npm run setup
npm start
```

> You can also edit `.env` manually (copy `.env.example` to `.env`) and set `CLOUDFLARE_TUNNEL_TOKEN=...` to launch your Cloudflare Tunnel automatically when `npm start` runs.

#### Checking & Updating (Method 1)
When a newer version is released on GitHub, ArixVM prints an update notice in your terminal and in **Settings**. Update in one command while preserving `.env` and `data/`:

```bash
npm run update
```

---

### Method 2: One-Line Linux Installer (Pterodactyl-Style)

Run the interactive installer as `root` on Ubuntu/Debian/RHEL:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/muditkumarprajapati/ArixVM/main/install.sh)
```

Menu options:
1. **Install Dependencies** — Installs Node.js 20 LTS, build tools, SQLite, Nginx, Certbot, and optional `cloudflared`.
2. **Install Control Panel (ArixVM)** — Prompts for install path, port, domain/FQDN, Nginx+SSL or Cloudflare Tunnel Token, and your initial Admin username/email/password, then sets up `arixvm.service`.
3. **Update ArixVM** — Backs up `.env` and `data/`, pulls the latest release, updates dependencies, and restarts `arixvm.service`.
4. **Uninstall ArixVM** — Stops/removes `arixvm.service`, Nginx vhost, and optionally panel files.
