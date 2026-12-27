#!/usr/bin/env python3
"""Create .env from .env.example with fresh random keys. Needs only Python 3.

On a real server: python3 scripts/generate_env.py --domain your-domain
"""

import argparse
import base64
import os
import re
import secrets
import sys
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--domain", default="", help="the address of the server, for example app.example.org")
domain = parser.parse_args().domain.strip().lower().removeprefix("https://").rstrip("/")
if domain and not re.fullmatch(r"([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+", domain):
    sys.exit("Write only the domain, for example app.example.org")

root = Path(__file__).resolve().parents[1]
target = root / ".env"
if target.exists():
    sys.exit(".env already exists. A new FERNET_KEY would make existing reports unreadable, so nothing was changed.")

values = {
    "POSTGRES_PASSWORD": secrets.token_urlsafe(24),
    "FERNET_KEY": base64.urlsafe_b64encode(os.urandom(32)).decode(),
    "JWT_SECRET": secrets.token_urlsafe(48),
    "PIN_PEPPER": secrets.token_urlsafe(48),
}
lines = []
for line in (root / ".env.example").read_text("utf-8").splitlines():
    key = line.split("=", 1)[0]
    lines.append(f"{key}={values[key]}" if key in values else line)
if domain:
    lines += ["", "# --- Real server ---", f"DOMAIN={domain}", "COMPOSE_FILE=docker-compose.yml:docker-compose.production.yml"]
target.write_text("\n".join(lines) + "\n", "utf-8")
target.chmod(0o600)
print("Created .env. Add your ADDIS_API_KEY to it to turn on the AI advisor.")
