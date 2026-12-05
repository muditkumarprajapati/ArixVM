<div align="center">

<img src="public/arixvm-logo.png" alt="ArixVM Logo" width="84" height="84" />

# ArixVM

**The Next-Gen Proxmox VE VPS & Container Management Panel**

[![Release](https://img.shields.io/github/v/release/muditkumarprajapati/ArixVM?style=flat-square&color=111827&label=Release)](https://github.com/muditkumarprajapati/ArixVM/releases)
[![Stars](https://img.shields.io/github/stars/muditkumarprajapati/ArixVM?style=flat-square&color=111827)](https://github.com/muditkumarprajapati/ArixVM/stargazers)
[![Forks](https://img.shields.io/github/forks/muditkumarprajapati/ArixVM?style=flat-square&color=111827)](https://github.com/muditkumarprajapati/ArixVM/network/members)
[![Issues](https://img.shields.io/github/issues/muditkumarprajapati/ArixVM?style=flat-square&color=111827)](https://github.com/muditkumarprajapati/ArixVM/issues)
[![License](https://img.shields.io/github/license/muditkumarprajapati/ArixVM?style=flat-square&color=111827)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B%20%2F%2020%20LTS-16a34a?style=flat-square)](https://nodejs.org/)
[![Proxmox VE](https://img.shields.io/badge/Proxmox%20VE-7.x%20%2F%208.x%2B-E57000?style=flat-square)](https://www.proxmox.com/)

[Website](https://arixvm.arixbyte.com) · [Live Preview](https://vm.arixbyte.com) · [Download ZIP](https://github.com/muditkumarprajapati/ArixVM/archive/refs/heads/main.zip) · [Releases](https://github.com/muditkumarprajapati/ArixVM/releases) · [Discord](https://discord.arixbyte.com)

</div>

---

## Overview

**ArixVM** is a free, open-source, self-hosted **Proxmox VE** control panel built with **Node.js, Express, SQLite, and Socket.IO**. Engineered for speed and clarity in both **Light** and **Pure-Black Dark** themes, it gives hosting providers and homelab operators complete control over KVM virtual machines and LXC containers.

| Resource | Link |
| --- | --- |
| **Website** | [https://arixvm.arixbyte.com](https://arixvm.arixbyte.com) |
| **Live Preview** | [https://vm.arixbyte.com](https://vm.arixbyte.com) |
| **Community & Support** | [https://discord.arixbyte.com](https://discord.arixbyte.com) |

---

## Screenshots

### Overview Dashboard (Dark & Light)
<p align="center">
  <img src="docs/screenshots/panel-overview-dark.png" alt="ArixVM Overview Dark" width="49%" />
  <img src="docs/screenshots/panel-overview-light.png" alt="ArixVM Overview Light" width="49%" />
</p>

### Virtual Servers, 4-Step Deploy Wizard & User Discord Webhooks
<p align="center">
  <img src="docs/screenshots/panel-servers-dark.png" alt="Virtual Servers" width="32%" />
  <img src="docs/screenshots/panel-create-dark.png" alt="Deploy Virtual Server" width="32%" />
  <img src="docs/screenshots/panel-webhooks-dark.png" alt="User Discord Webhooks" width="32%" />
</p>

---

## Key Features

- **Multi-Node Proxmox VE Cluster**: Connect and monitor multiple Proxmox VE nodes with **AES-256-GCM** encrypted API tokens.
- **Full KVM & LXC Lifecycle**: Start, stop, shutdown, reboot, reset, clone, resize disks, edit CPU/RAM specs, manage snapshots/backups, and reinstall OS.
- **Interactive Web Console**: Built-in `xterm.js` terminal & VNC WebSocket proxy directly in the browser.
- **User Discord Webhooks**: Users can connect Discord webhooks and view logs for start, stop, OS reinstalls, 24h expiry warnings, and auto-suspensions.
- **Dedicated IP Pools & Expiry Worker**: Automated IPv4/IPv6 pool assignment and scheduled expiration/suspension lifecycle.
- **Scoped REST API Keys**: Generate `arixvm_live_` API keys with granular scopes, rate limits, and CIDR IP whitelisting.
- **Built-in Cloudflare Tunnel & Auto-Updater**: Set `CLOUDFLARE_TUNNEL_TOKEN` in `.env` and update cleanly with `npm run update`.

---

## Installation

### Method 1: Download ZIP / Direct Node.js Server

1. [Download the latest ZIP](https://github.com/muditkumarprajapati/ArixVM/archive/refs/heads/main.zip) (or `git clone https://github.com/muditkumarprajapati/ArixVM.git`) and extract it.
2. Install dependencies and run the interactive terminal setup wizard (prompts for Port, Domain, optional `CLOUDFLARE_TUNNEL_TOKEN`, and Admin credentials):

```bash
npm install --omit=dev
npm run setup
npm start
```

When a newer version is released, ArixVM alerts you in the terminal and in **Settings**. Update in one command while preserving `.env` and `data/`:

```bash
npm run update
```

#### Pterodactyl / Pelican Node.js Container Startup Command
If you host ArixVM inside a Pterodactyl/Pelican Node.js egg (`nodejs_22`), use this startup command so `better-sqlite3` and `sqlite3` build cleanly and `cloudflare.js` is optional:

```bash
if [[ -d .git ]] && [[ ${AUTO_UPDATE} == "1" ]]; then git pull; fi; if [[ ! -z ${NODE_PACKAGES} ]]; then /usr/local/bin/npm install ${NODE_PACKAGES}; fi; if [[ ! -z ${UNNODE_PACKAGES} ]]; then /usr/local/bin/npm uninstall ${UNNODE_PACKAGES}; fi; if [ -f /home/container/package.json ]; then /usr/local/bin/npm install-scripts approve better-sqlite3 sqlite3 2>/dev/null || true; /usr/local/bin/npm install --omit=dev; fi; if [ -f /home/container/cloudflare.js ]; then /usr/local/bin/node /home/container/cloudflare.js & fi; /usr/local/bin/node "/home/container/${MAIN_FILE}" ${NODE_ARGS}
```

---

### Method 2: One-Line Linux Installer (`install.sh`)

Run as `root` on Ubuntu, Debian, or RHEL-based servers:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/muditkumarprajapati/ArixVM/main/install.sh)
```

Interactive menu options:
1. **Install Dependencies** — Node.js 20 LTS, build tools, SQLite, Nginx, Certbot, and optional `cloudflared`.
2. **Install Control Panel (ArixVM)** — Prompts for install path, port, domain/FQDN, Nginx+SSL or Cloudflare Tunnel Token, and Admin credentials, then creates `arixvm.service`.
3. **Update ArixVM** — Backs up `.env` and `data/`, pulls the latest release, and restarts `arixvm.service`.
4. **Uninstall ArixVM** — Cleanly stops/removes `arixvm.service` and optional Nginx configuration.

---

### Method 3: npm, Docker (GHCR) & Flatpak

#### npm CLI
```bash
npm install -g arixvm
arixvm setup
arixvm start
```

#### Docker / GitHub Container Registry
```bash
docker run -d --name arixvm \
  -p 3001:3001 \
  -v arixvm_data:/app/data \
  -e SESSION_SECRET=change-this-to-a-random-64-char-secret \
  -e ENCRYPTION_KEY=change-this-to-a-random-64-char-secret \
  ghcr.io/muditkumarprajapati/arixvm:latest
```

#### Flatpak
```bash
flatpak-builder --user --install --force-clean build-dir packaging/flatpak/com.arixbyte.ArixVM.yml
flatpak run com.arixbyte.ArixVM
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Node.js, Express, Socket.IO, `ws` |
| **Database** | SQLite (`better-sqlite3`, zero external DB required) |
| **Security** | AES-256-GCM encryption, CSRF protection, Helmet, Rate Limiting |
| **Frontend** | Vanilla HTML/CSS/JS, Geist & Geist Mono, `xterm.js` |

---

<div align="center">

**Built by Mudit Kumar · Copyright © 2023–2026 ArixByte Studios**

For support or help, join our [Discord](https://discord.arixbyte.com).

</div>
