#!/usr/bin/env bash
# Run once on Ubuntu. Sets up the database, backend, dashboard and app, without Docker.
# Safe to run again: it keeps an existing database and existing keys.
set -euo pipefail
cd "$(dirname "$0")/.."
step() { printf '\n\033[1;36m== %s\033[0m\n' "$1"; }
stop() { printf '\n\033[1;31m%s\033[0m\n' "$1"; exit 1; }

for tool in python3 node npm psql; do command -v "$tool" >/dev/null || stop "Missing: $tool. Install it, then run this again."; done
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || stop "Node.js 20 or newer is needed. You have $(node --version)."
pg_isready -q || stop "PostgreSQL is not running. Start it with: sudo systemctl start postgresql"

step "1 of 5  Database (Ubuntu may ask for your computer password)"
me="$(id -un)"
as_admin() { (cd / && sudo -u postgres "$@"); }
[ "$(as_admin psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$me'")" = 1 ] || as_admin createuser "$me"
[ "$(as_admin psql -tAc "SELECT 1 FROM pg_database WHERE datname='calcdb'")" = 1 ] || as_admin createdb --owner="$me" calcdb

step "2 of 5  Backend packages"
[ -x backend/.venv/bin/python ] || python3 -m venv backend/.venv
resume=(); backend/.venv/bin/pip install --help | grep -q -- --resume-retries && resume=(--resume-retries 50)
backend/.venv/bin/pip install --timeout 120 --retries 10 "${resume[@]}" -r backend/requirements.txt

step "3 of 5  Keys, tables and demo data"
if [ ! -f backend/.env ]; then
  backend/.venv/bin/python - <<'PY'
import os, secrets
from pathlib import Path
from cryptography.fernet import Fernet
lines = [
    "ENVIRONMENT=development", "SEED_DEMO_DATA=true",
    "# Signs in to PostgreSQL as your Ubuntu user, so there is no database password.",
    "DATABASE_URL=postgresql+asyncpg:///calcdb?host=/var/run/postgresql",
    "# Keep FERNET_KEY safe: without it, saved reports cannot be read.",
    f"FERNET_KEY={Fernet.generate_key().decode()}",
    f"JWT_SECRET={secrets.token_urlsafe(48)}", f"PIN_PEPPER={secrets.token_urlsafe(48)}",
    "# Add your key here to turn on the AI advisor, then restart.", "ADDIS_API_KEY=",
    "COOKIE_SECURE=false",
    "# 8081 is only for previewing the app in a browser.",
    "DASHBOARD_ORIGINS=http://localhost:3000,http://localhost:8081",
]
with open(os.open(Path("backend/.env"), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
    file.write("\n".join(lines) + "\n")
print("Created backend/.env")
PY
fi
(cd backend && .venv/bin/python -m alembic upgrade head && .venv/bin/python -m app.seed)

step "4 of 5  Dashboard packages"
(cd dashboard && npm ci --no-audit --no-fund --fetch-retries 10 --fetch-timeout 600000)
step "5 of 5  App packages"
(cd mobile && npm ci --no-audit --no-fund --fetch-retries 10 --fetch-timeout 600000)

printf '\n\033[1;32mReady. Start everything with:  bash scripts/start.sh\033[0m\n'
