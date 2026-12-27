#!/bin/sh
# Saves a copy of the database in backups/ and keeps the newest 14.
# The copies cannot be read without FERNET_KEY and PIN_PEPPER from .env: keep those somewhere else.
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
file="backups/$(date +%Y-%m-%d_%H%M%S).dump"
docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$file.part"
mv "$file.part" "$file"
ls -1t backups/*.dump | tail -n +15 | while read -r old; do rm -- "$old"; done
echo "Saved $file"
