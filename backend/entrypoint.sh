#!/bin/sh
set -e
alembic upgrade head
if [ "$SEED_DEMO_DATA" = "true" ]; then
  python -m app.seed
fi
# One worker on purpose: live alerts are held in this process (see app/realtime.py).
# No access log, so the server keeps no list of who connected and when.
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1 --no-access-log
