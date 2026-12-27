#!/usr/bin/env bash
# Starts the backend, the dashboard and the app together. Ctrl+C stops all three.
set -euo pipefail
cd "$(dirname "$0")/.."
stop() { printf '\n\033[1;31m%s\033[0m\n' "$1"; exit 1; }
[ -f backend/.env ] && [ -d dashboard/node_modules ] && [ -d mobile/node_modules ] || stop "Run this first:  bash scripts/setup.sh"
pg_isready -q || stop "PostgreSQL is not running. Start it with: sudo systemctl start postgresql"
for port in 8000 3000 8081; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    stop "Port $port is already in use. Stop the other project first: go to its terminals and press Ctrl+C."
  fi
done

# After a git pull the database may need new columns. This does nothing when it is up to date.
(cd backend && .venv/bin/python -m alembic upgrade head >/dev/null) || stop "The database could not be updated. Run: bash scripts/setup.sh"

mkdir -p .logs
set -m   # each program gets its own group, so that Ctrl+C can stop all of its parts
pids=()
finish() {
  trap - EXIT
  for pid in "${pids[@]}"; do kill -- "-$pid" 2>/dev/null || true; done
  # Give them a moment to finish, then make sure nothing keeps a port.
  for _ in 1 2 3 4 5 6; do
    alive=0; for pid in "${pids[@]}"; do kill -0 -- "-$pid" 2>/dev/null && alive=1; done
    [ "$alive" = 0 ] && break; sleep 0.5
  done
  for pid in "${pids[@]}"; do kill -9 -- "-$pid" 2>/dev/null || true; done
  echo; echo "Stopped."
}
trap finish EXIT
trap 'exit 0' INT TERM

(cd backend && exec .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log --timeout-graceful-shutdown 2) >.logs/backend.log 2>&1 &
pids+=($!)
(cd dashboard && NEXT_TELEMETRY_DISABLED=1 exec npm run dev) >.logs/dashboard.log 2>&1 &
pids+=($!)

printf 'Starting the backend'
for _ in $(seq 40); do curl -fs http://localhost:8000/health >/dev/null && break; printf .; sleep 1; done
curl -fs http://localhost:8000/health >/dev/null || { echo; tail -20 .logs/backend.log; stop "The backend did not start. The reason is above."; }
cat <<'TXT'
 ready

  Dashboard        http://localhost:3000
  App in browser   http://localhost:8081   (F12, then Ctrl+Shift+M for phone view)
  App on a phone   scan the QR code below with Expo Go for SDK 54

  Admin            admin@example.com    Demo-Admin-2026
  Caseworker       abeba@example.com    Demo-Dassc-2026
  Caseworker       chaltu@example.com   Demo-Chaltu-2026

  Ctrl+C stops everything.
TXT
cd mobile
set +m   # the app keeps this terminal, for the QR code and its keys
npx expo start
