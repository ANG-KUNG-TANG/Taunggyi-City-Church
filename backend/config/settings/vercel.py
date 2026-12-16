"""Production settings for Vercel Functions."""

from django.core.exceptions import ImproperlyConfigured

from .prod import *  # noqa: F403,F401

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
