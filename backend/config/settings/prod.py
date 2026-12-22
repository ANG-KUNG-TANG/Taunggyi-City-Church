import os
import re
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured

REQUIRED_ENV = (
    "DEBUG",
    "SECRET_KEY",
    "JWT_SECRET_KEY",
    "DJANGO_ALLOWED_HOSTS",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
    "DB_HOST",
    "DB_PORT",
    "TCC_LOCAL_REHEARSAL",
)

for name in REQUIRED_ENV:
    if not os.environ.get(name, "").strip():
        raise ImproperlyConfigured(f"Required deployment variable missing: {name}")

if os.environ.get("DJANGO_ALLOW_ASYNC_UNSAFE"):
    raise ImproperlyConfigured("Async safety bypass is prohibited in deployment.")

if os.environ["DEBUG"].lower() != "false":
    raise ImproperlyConfigured("Deployment requires DEBUG=False.")

if os.environ["TCC_LOCAL_REHEARSAL"].lower() not in {"true", "false"}:
    raise ImproperlyConfigured("Invalid rehearsal mode.")

from .base import *  # noqa: E402,F403,F401


def valid_signing_key(value):
    return (
        len(value) >= 64
        and re.fullmatch(r"[0-9a-fA-F]+", value) is not None
        and len(set(value.lower())) >= 8
    )


if not valid_signing_key(SECRET_KEY):
    raise ImproperlyConfigured("Invalid Django signing key.")

if not valid_signing_key(JWT_SECRET_KEY):
    raise ImproperlyConfigured("Invalid JWT signing key.")

if SECRET_KEY.lower() == JWT_SECRET_KEY.lower():
    raise ImproperlyConfigured("Django and JWT signing keys must be different.")

DEBUG = False
TCC_LOCAL_REHEARSAL = env.bool("TCC_LOCAL_REHEARSAL")
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS")

if TCC_LOCAL_REHEARSAL:
    if ALLOWED_HOSTS != ["localhost"]:
        raise ImproperlyConfigured("Rehearsal requires localhost only.")

    if DATABASES["default"]["NAME"] != "tcc_rehearsal":
        raise ImproperlyConfigured("Rehearsal requires its isolated database.")
else:
    hostname_pattern = (
        r"(?=.{1,253}$)"
        r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
        r"[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?"
    )

    for host in ALLOWED_HOSTS:
        if not re.fullmatch(hostname_pattern, host.lower()) or host.lower() in {
            "your-production-domain.com",
            "example.com",
        }:
            raise ImproperlyConfigured("Invalid production allowed host.")

    if not ALLOWED_HOSTS:
        raise ImproperlyConfigured("Production allowed hosts are required.")

# Security counters require a dedicated shared store in real deployments.
TCC_SECURITY_LIMITS_ENABLED = (
    env.bool(
        "TCC_SECURITY_LIMITS_ENABLED",
        default=False,
    )
    and not TCC_LOCAL_REHEARSAL
)
if TCC_SECURITY_LIMITS_ENABLED:
    security_redis = urlsplit(TCC_SECURITY_REDIS_URL)
    if (
        security_redis.scheme != "rediss"
        or not security_redis.hostname
        or not security_redis.password
    ):
        raise ImproperlyConfigured("Authenticated TLS security Redis URL is required.")

if TCC_TURNSTILE_REQUIRED and (
    not TCC_SECURITY_LIMITS_ENABLED
    or not TCC_TURNSTILE_SECRET
    or not TCC_TURNSTILE_HOSTNAMES
):
    raise ImproperlyConfigured(
        "Turnstile requires shared counters, secret and hostnames."
    )

# The general application cache remains independent.
CACHE_BACKEND = env("CACHE_BACKEND", default="locmem")

if CACHE_BACKEND == "redis":
    redis_location = env("REDIS_URL", default="")
    redis_parts = urlsplit(redis_location)

    if (
        redis_parts.scheme not in ("redis", "rediss")
        or not redis_parts.hostname
        or not redis_parts.password
    ):
        raise ImproperlyConfigured("An authenticated Redis URL is required.")

    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": redis_location,
            "TIMEOUT": CACHE_DEFAULT_EXPIRE,
        }
    }

elif CACHE_BACKEND == "locmem":
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "tcc-production-cache",
            "TIMEOUT": CACHE_DEFAULT_EXPIRE,
            "OPTIONS": {"MAX_ENTRIES": 1000},
        }
    }

else:
    raise ImproperlyConfigured("Unsupported cache backend.")

SESSION_ENGINE = "django.contrib.sessions.backends.db"

# HTTPS security
SECURE_SSL_REDIRECT = not TCC_LOCAL_REHEARSAL
SESSION_COOKIE_SECURE = not TCC_LOCAL_REHEARSAL
CSRF_COOKIE_SECURE = not TCC_LOCAL_REHEARSAL
AUTH_REFRESH_COOKIE_SECURE = not TCC_LOCAL_REHEARSAL

SECURE_HSTS_SECONDS = 0 if TCC_LOCAL_REHEARSAL else 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

# Requires a trusted reverse proxy.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Cookie security
SESSION_COOKIE_HTTPONLY = True
AUTH_REFRESH_COOKIE_HTTPONLY = True

# React must read the CSRF cookie.
CSRF_COOKIE_HTTPONLY = False

SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
AUTH_REFRESH_COOKIE_SAMESITE = "Lax"

SESSION_COOKIE_DOMAIN = None
CSRF_COOKIE_DOMAIN = None
AUTH_REFRESH_COOKIE_DOMAIN = None

# CORS and CSRF
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])
CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS

# Restricted production diagnostic logging
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "safe_json": {
            "()": "config.production_logging.SafeJSONFormatter",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "safe_json",
        },
    },
    "loggers": {
        "django": {
            "handlers": ["console"],
            "level": "INFO",
            "propagate": False,
        },
        "django.db.backends": {
            "handlers": ["console"],
            "level": "ERROR",
            "propagate": False,
        },
        "django.request": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
    },
    "root": {
        "handlers": ["console"],
        "level": "INFO",
    },
}

# REST Framework
REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] = ("rest_framework.renderers.JSONRenderer",)

REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"] = [
    "rest_framework.permissions.IsAuthenticated"
]

REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {
    "anon": "100/day",
    "user": "1000/day",
}
