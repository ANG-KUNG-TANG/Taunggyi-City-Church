"""Generate a new, private deployment environment; never overwrite one."""

import argparse
import os
import re
import secrets
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--domain", help="Real DNS hostname; omit for localhost rehearsal")
args = parser.parse_args()
local = args.domain is None
host = "localhost" if local else args.domain.lower()
if not local and not re.fullmatch(
    r"(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?",
    host,
):
    parser.error("Use a DNS hostname without https:// or a path")
path = Path(__file__).resolve().parent / ".env.prod"
db_password = secrets.token_hex(32)
values = {
    "DJANGO_SETTINGS_MODULE": "config.settings.deploy",
    "DEBUG": "False",
    "CACHE_BACKEND": "locmem",
    "SECRET_KEY": secrets.token_hex(48),
    "JWT_SECRET_KEY": secrets.token_hex(48),
    "DB_NAME": "tcc_rehearsal" if local else "tcc_production",
    "DB_USER": "tcc",
    "DB_PASSWORD": db_password,
    "DB_HOST": "db",
    "DB_PORT": "5432",
    "DJANGO_ALLOWED_HOSTS": host,
    "CORS_ALLOWED_ORIGINS": "",
    "TCC_LOCAL_REHEARSAL": str(local).lower(),
    "TCC_SITE_ADDRESS": f"http://{host}" if local else host,
    "TCC_HTTP_BIND": "127.0.0.1:8080" if local else "0.0.0.0:80",
    "TCC_HTTPS_BIND": "127.0.0.1:8443" if local else "0.0.0.0:443",
}
try:
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
except FileExistsError:
    raise SystemExit("Environment already exists; no changes made.")
with os.fdopen(fd, "w") as stream:
    stream.writelines(f"{key}={value}\n" for key, value in values.items())
print(f"Created private environment: {path.name}; keep it out of Git.")
