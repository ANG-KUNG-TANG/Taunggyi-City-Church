"""Production settings for Vercel Functions."""

from django.core.exceptions import ImproperlyConfigured

import os

# Consume credentials injected by the Neon integration.
NEON_VARIABLES = {
    "DB_HOST": "PGHOST",
    "DB_NAME": "PGDATABASE",
    "DB_USER": "PGUSER",
    "DB_PASSWORD": "PGPASSWORD",
}

for target, source in NEON_VARIABLES.items():
    value = os.environ.get(source)

    if not value:
        raise ImproperlyConfigured(f"Missing Neon environment variable: {source}")

    if target in os.environ and os.environ[target] != value:
        raise ImproperlyConfigured(f"Conflicting database configuration: {target}")

    os.environ[target] = value

os.environ.setdefault("DB_PORT", "5432")

# Allow only explicitly configured or Vercel-assigned hosts.
hosts = [
    host.strip()
    for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",")
    if host.strip()
]

for variable in ("VERCEL_URL", "VERCEL_BRANCH_URL"):
    hostname = os.environ.get(variable)
    if hostname and hostname not in hosts:
        hosts.append(hostname)

os.environ["DJANGO_ALLOWED_HOSTS"] = ",".join(hosts)

from .prod import *  # noqa: E402,F403,F401

if TCC_LOCAL_REHEARSAL:
    raise ImproperlyConfigured("Vercel requires production security settings.")

if CACHE_BACKEND != "locmem":
    raise ImproperlyConfigured("Redis integration is deferred for Vercel.")

# Use short-lived database connections.
DATABASES["default"]["CONN_MAX_AGE"] = 0
DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True

# Require encrypted PostgreSQL connections.
DATABASES["default"]["OPTIONS"].update(
    {
        "sslmode": "verify-full",
        "sslrootcert": "system",
    }
)

# Preserve the existing HTTP ASGI application.
ASGI_APPLICATION = "config.asgi.application"

# Explicit trusted frontend origins.
CSRF_TRUSTED_ORIGINS = env.list(
    "CSRF_TRUSTED_ORIGINS",
    default=[],
)

# Do not send email contents to diagnostic logs.
EMAIL_BACKEND = env(
    "EMAIL_BACKEND",
    default="django.core.mail.backends.dummy.EmailBackend",
)
