#!/usr/bin/env bash
set -euo pipefail

# ArixVM — Interactive Installer, Updater & Uninstaller
# Usage: bash <(curl -fsSL https://raw.githubusercontent.com/muditkumarprajapati/ArixVM/main/install.sh)

REPO_URL="https://github.com/muditkumarprajapati/ArixVM.git"
RAW_PKG_URL="https://raw.githubusercontent.com/muditkumarprajapati/ArixVM/main/package.json"
DEFAULT_DIR="/var/www/arixvm"
SERVICE_NAME="arixvm"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

print_banner() {
  clear 2>/dev/null || true
  echo -e "${BOLD}"
  echo "   ___       _      _    ____  ___"
  echo "  / _ | ____(_)_ __| |  / /  |/  /"
  echo " / __ |/ __/ /\ \ /| | / / /|_/ / "
  echo "/_/ |_/_/ /_//_\_\ |___/_/  /_/   "
  echo -e "${NC}"
  echo -e "${CYAN}ArixVM Proxmox VE VPS Management Panel — Installer${NC}"
  echo "------------------------------------------------------------"
}

require_root() {
  if [[ "${EUID}" -ne 0 ]]; then
    echo -e "${RED}[ERROR]${NC} Please run this installer as root (sudo -i or sudo bash)."
    exit 1
  fi
}

install_dependencies() {
  echo -e "\n${CYAN}[1/3] Updating system packages & installing build tools...${NC}"
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -y
    apt-get install -y curl git unzip sqlite3 build-essential python3 make g++ ca-certificates gnupg nginx certbot python3-certbot-nginx
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y curl git unzip sqlite gcc-c++ make python3 nginx certbot python3-certbot-nginx
  else
    echo -e "${RED}[ERROR]${NC} Unsupported package manager. Please install Node.js 20+, git, curl, sqlite3, nginx manually."
    exit 1
  fi

  echo -e "\n${CYAN}[2/3] Installing Node.js 20 LTS...${NC}"
  if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 18 ]]; then
    if command -v apt-get >/dev/null 2>&1; then
      curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
      apt-get install -y nodejs
    elif command -v dnf >/dev/null 2>&1; then
      curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
      dnf install -y nodejs
    fi
  else
    echo -e "${GREEN}[OK]${NC} Node.js $(node -v) already installed."
  fi

  read -rp "Install cloudflared (for Cloudflare Tunnel support)? [Y/n]: " INSTALL_CF
  INSTALL_CF="${INSTALL_CF:-Y}"
  if [[ "$INSTALL_CF" =~ ^[Yy]$ ]]; then
    echo -e "\n${CYAN}[3/3] Installing cloudflared...${NC}"
    if ! command -v cloudflared >/dev/null 2>&1; then
      ARCH=$(uname -m)
      case "$ARCH" in
        x86_64|amd64) CF_ARCH="amd64" ;;
        aarch64|arm64) CF_ARCH="arm64" ;;
        *) CF_ARCH="amd64" ;;
      esac
      curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${CF_ARCH}" -o /usr/local/bin/cloudflared
      chmod +x /usr/local/bin/cloudflared
      echo -e "${GREEN}[OK]${NC} cloudflared installed."
    else
      echo -e "${GREEN}[OK]${NC} cloudflared already installed."
    fi
  fi

  echo -e "\n${GREEN}[DONE]${NC} Dependencies installed successfully!"
}

install_panel() {
  echo -e "\n${BOLD}=== Install ArixVM Control Panel ===${NC}\n"

  if ! command -v node >/dev/null 2>&1 || ! command -v git >/dev/null 2>&1; then
    echo -e "${YELLOW}[WARN]${NC} Node.js or git not detected. Installing dependencies first..."
    install_dependencies
  fi

  read -rp "Install directory [${DEFAULT_DIR}]: " INSTALL_DIR
  INSTALL_DIR="${INSTALL_DIR:-$DEFAULT_DIR}"

  read -rp "Panel Port [3001]: " PANEL_PORT
  PANEL_PORT="${PANEL_PORT:-3001}"

  read -rp "Panel Domain / FQDN (e.g. panel.example.com, leave blank for IP/Tunnel): " PANEL_DOMAIN
  PANEL_DOMAIN="${PANEL_DOMAIN:-}"

  echo ""
  echo "Select how you want to expose ArixVM:"
  echo "  1) Nginx Reverse Proxy + Let's Encrypt SSL (Certbot)"
  echo "  2) Cloudflare Tunnel (using Tunnel Token)"
  echo "  3) Direct IP:Port only (no proxy / SSL)"
  read -rp "Choice [1-3, default 3]: " EXPOSE_CHOICE
  EXPOSE_CHOICE="${EXPOSE_CHOICE:-3}"

  CF_TOKEN=""
  SSL_EMAIL=""
  if [[ "$EXPOSE_CHOICE" == "1" ]]; then
    if [[ -z "$PANEL_DOMAIN" ]]; then
      read -rp "Enter your domain (FQDN) for Nginx & SSL: " PANEL_DOMAIN
    fi
    read -rp "Email address for Let's Encrypt SSL notifications: " SSL_EMAIL
  elif [[ "$EXPOSE_CHOICE" == "2" ]]; then
    read -rp "Enter your Cloudflare Tunnel Token: " CF_TOKEN
  fi

  echo -e "\n${BOLD}--- Create Initial Administrator Account ---${NC}"
  read -rp "Admin Username [admin]: " ADMIN_USER
  ADMIN_USER="${ADMIN_USER:-admin}"

  read -rp "Admin Email [admin@arixvm.local]: " ADMIN_EMAIL
  ADMIN_EMAIL="${ADMIN_EMAIL:-admin@arixvm.local}"

  while true; do
    read -rsp "Admin Password: " ADMIN_PASS
    echo ""
    if [[ -z "$ADMIN_PASS" ]]; then
      echo -e "${RED}Password cannot be empty.${NC}"
      continue
    fi
    read -rsp "Confirm Admin Password: " ADMIN_PASS_CONFIRM
    echo ""
    if [[ "$ADMIN_PASS" != "$ADMIN_PASS_CONFIRM" ]]; then
      echo -e "${RED}Passwords do not match. Try again.${NC}"
      continue
    fi
    break
  done

  echo -e "\n${CYAN}[1/5] Cloning ArixVM repository into ${INSTALL_DIR}...${NC}"
  if [[ -d "${INSTALL_DIR}/.git" ]]; then
    git -C "$INSTALL_DIR" fetch origin main
    git -C "$INSTALL_DIR" reset --hard origin/main
  else
    mkdir -p "$(dirname "$INSTALL_DIR")"
    git clone "$REPO_URL" "$INSTALL_DIR"
  fi

  echo -e "${CYAN}[2/5] Installing Node.js dependencies...${NC}"
  cd "$INSTALL_DIR"
  npm install --omit=dev

  echo -e "${CYAN}[3/5] Generating .env configuration...${NC}"
  SESSION_SECRET=$(openssl rand -hex 32)
  ENCRYPTION_KEY=$(openssl rand -hex 32)
  COOKIE_SECURE="false"
  TRUST_PROXY="0"
  if [[ "$EXPOSE_CHOICE" == "1" || "$EXPOSE_CHOICE" == "2" ]]; then
    COOKIE_SECURE="true"
    TRUST_PROXY="1"
  fi

  cat > "${INSTALL_DIR}/.env" <<EOF
PORT=${PANEL_PORT}
HOST=0.0.0.0
NODE_ENV=production
DB_PATH=./data/arixvm.sqlite
SESSION_SECRET=${SESSION_SECRET}
ENCRYPTION_KEY=${ENCRYPTION_KEY}
COOKIE_SECURE=${COOKIE_SECURE}
TRUST_PROXY=${TRUST_PROXY}
PANEL_DOMAIN=${PANEL_DOMAIN}
CLOUDFLARE_TUNNEL_TOKEN=${CF_TOKEN}
DISCORD_2FA_ENABLED=false
EOF

  echo -e "${CYAN}[4/5] Seeding administrator account...${NC}"
  node "${INSTALL_DIR}/app.js" \
    --create-admin \
    --admin-user="${ADMIN_USER}" \
    --admin-email="${ADMIN_EMAIL}" \
    --admin-pass="${ADMIN_PASS}" \
    --setup-only

  echo -e "${CYAN}[5/5] Creating systemd service (${SERVICE_NAME}.service)...${NC}"
  cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=ArixVM Proxmox VPS Management Panel
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=${INSTALL_DIR}
ExecStart=/usr/bin/node ${INSTALL_DIR}/app.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable "$SERVICE_NAME"
  systemctl restart "$SERVICE_NAME"

  if [[ "$EXPOSE_CHOICE" == "1" && -n "$PANEL_DOMAIN" ]]; then
    echo -e "${CYAN}[Nginx] Configuring reverse proxy for ${PANEL_DOMAIN}...${NC}"
    cat > "/etc/nginx/sites-available/${SERVICE_NAME}.conf" <<EOF
server {
    listen 80;
    server_name ${PANEL_DOMAIN};

    location / {
        proxy_pass http://127.0.0.1:${PANEL_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
    ln -sf "/etc/nginx/sites-available/${SERVICE_NAME}.conf" "/etc/nginx/sites-enabled/${SERVICE_NAME}.conf"
    nginx -t && systemctl reload nginx
    if [[ -n "$SSL_EMAIL" ]]; then
      certbot --nginx -d "$PANEL_DOMAIN" --non-interactive --agree-tos -m "$SSL_EMAIL" --redirect || \
        echo -e "${YELLOW}[WARN]${NC} Certbot SSL failed (check DNS A-record). You can retry later: certbot --nginx -d ${PANEL_DOMAIN}"
    fi
  fi

  echo -e "\n${GREEN}============================================================${NC}"
  echo -e "${GREEN}   ArixVM Installed & Running Successfully!${NC}"
  echo -e "${GREEN}============================================================${NC}"
  echo -e "Service:   systemctl status ${SERVICE_NAME}"
  echo -e "Directory: ${INSTALL_DIR}"
  if [[ -n "$PANEL_DOMAIN" ]]; then
    echo -e "URL:       https://${PANEL_DOMAIN}"
  else
    echo -e "URL:       http://$(hostname -I | awk '{print $1}'):${PANEL_PORT}"
  fi
  echo -e "Admin:     ${ADMIN_USER} (${ADMIN_EMAIL})"
  echo ""
}

update_panel() {
  echo -e "\n${BOLD}=== Update ArixVM ===${NC}\n"
  read -rp "ArixVM install directory [${DEFAULT_DIR}]: " INSTALL_DIR
  INSTALL_DIR="${INSTALL_DIR:-$DEFAULT_DIR}"

  if [[ ! -d "$INSTALL_DIR" ]]; then
    echo -e "${RED}[ERROR]${NC} Directory ${INSTALL_DIR} does not exist."
    exit 1
  fi

  cd "$INSTALL_DIR"
  echo -e "${CYAN}[1/4] Backing up .env and database...${NC}"
  BACKUP_DIR="${INSTALL_DIR}/data/backup-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BACKUP_DIR"
  [[ -f "${INSTALL_DIR}/.env" ]] && cp "${INSTALL_DIR}/.env" "${BACKUP_DIR}/.env"
  [[ -f "${INSTALL_DIR}/data/arixvm.sqlite" ]] && cp "${INSTALL_DIR}/data/arixvm.sqlite" "${BACKUP_DIR}/arixvm.sqlite"

  echo -e "${CYAN}[2/4] Pulling latest ArixVM release...${NC}"
  if [[ -d "${INSTALL_DIR}/.git" ]]; then
    git fetch origin main
    git reset --hard origin/main
  else
    node "${INSTALL_DIR}/scripts/update.js" --yes --force
  fi

  echo -e "${CYAN}[3/4] Installing dependencies...${NC}"
  npm install --omit=dev

  echo -e "${CYAN}[4/4] Restarting ${SERVICE_NAME} service...${NC}"
  systemctl restart "$SERVICE_NAME" 2>/dev/null || true

  echo -e "\n${GREEN}[DONE]${NC} ArixVM updated successfully! Backup saved at ${BACKUP_DIR}\n"
}

uninstall_panel() {
  echo -e "\n${BOLD}${RED}=== Uninstall ArixVM ===${NC}\n"
  read -rp "ArixVM install directory [${DEFAULT_DIR}]: " INSTALL_DIR
  INSTALL_DIR="${INSTALL_DIR:-$DEFAULT_DIR}"

  read -rp "Are you sure you want to uninstall ArixVM? [y/N]: " CONFIRM
  if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
    echo "Uninstall cancelled."
    return
  fi

  echo -e "${CYAN}[1/3] Stopping & removing systemd service...${NC}"
  systemctl stop "$SERVICE_NAME" 2>/dev/null || true
  systemctl disable "$SERVICE_NAME" 2>/dev/null || true
  rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
  systemctl daemon-reload

  echo -e "${CYAN}[2/3] Removing Nginx config (if present)...${NC}"
  rm -f "/etc/nginx/sites-enabled/${SERVICE_NAME}.conf" "/etc/nginx/sites-available/${SERVICE_NAME}.conf"
  systemctl reload nginx 2>/dev/null || true

  if [[ -d "$INSTALL_DIR" ]]; then
    read -rp "Delete all panel files including database at ${INSTALL_DIR}? [y/N]: " DEL_FILES
    if [[ "$DEL_FILES" =~ ^[Yy]$ ]]; then
      rm -rf "$INSTALL_DIR"
      echo -e "${GREEN}[OK]${NC} Removed ${INSTALL_DIR}."
    else
      echo -e "${YELLOW}[INFO]${NC} Kept ${INSTALL_DIR}."
    fi
  fi

  echo -e "\n${GREEN}[DONE]${NC} ArixVM has been uninstalled.\n"
}

main_menu() {
  require_root
  print_banner
  echo "What would you like to do?"
  echo "  1) Install Dependencies (Node.js 20, Nginx, Certbot, cloudflared)"
  echo "  2) Install Control Panel (ArixVM)"
  echo "  3) Update ArixVM"
  echo "  4) Uninstall ArixVM"
  echo "  0) Exit"
  echo ""
  read -rp "Select an option [0-4]: " CHOICE

  case "$CHOICE" in
    1) install_dependencies ;;
    2) install_panel ;;
    3) update_panel ;;
    4) uninstall_panel ;;
    0) exit 0 ;;
    *) echo -e "${RED}Invalid selection.${NC}"; exit 1 ;;
  esac
}

main_menu
