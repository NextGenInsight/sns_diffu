#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo "[deploy] Pulling latest main..."
git fetch origin main
git reset --hard origin/main

if [ -f .env.local ]; then
  set -a
  # shellcheck disable=SC1091
  source .env.local
  set +a
fi

echo "[deploy] Installing dependencies..."
npm ci

echo "[deploy] Building Next.js (NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH:-/})..."
npm run build

echo "[deploy] Restarting systemd service diffu..."
sudo systemctl restart diffu
sudo systemctl is-active --quiet diffu

echo "[deploy] Deployed $(git rev-parse --short HEAD) at $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
