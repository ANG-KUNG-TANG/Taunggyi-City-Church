import base64
from logging import config
import os
from pathlib import Path
import environ
from corsheaders.defaults import default_headers
from datetime import timedelta
import re
import warnings
import sys

warnings.filterwarnings("ignore", message="Valid config keys have changed in V2")

env = environ.Env(
    DEBUG=(bool, False),
    DJANGO_ALLOWED_HOSTS=(list, []),
    CORS_ALLOWED_ORIGINS=(list, []),
    SECURE_SSL_REDIRECT=(bool, False),
)

BASE_DIR = Path(__file__).resolve().parent.parent.parent
if os.environ.get("DJANGO_SETTINGS_MODULE") not in {
    "config.settings.prod",
    "config.settings.deploy",
    "config.settings.vercel",
}:
    environ.Env.read_env(os.path.join(BASE_DIR, ".env"))

# ──────────────────────────────
# Core
# ──────────────────────────────
SECRET_KEY = env("SECRET_KEY")
DEBUG = env("DEBUG")

# NEVER empty in prod → enforced in prod.py
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=["127.0.0.1", "localhost"])
# ──────────────────────────────
# Apps
# ──────────────────────────────
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "daphne",
    "channels",
    "django.contrib.staticfiles",
    "rest_framework",
    "django_filters",
    "django_cleanup.apps.CleanupConfig",
    "corsheaders",
    "crispy_forms",
    "crispy_bootstrap5",
    "apps.accounts.apps.AccountsConfig",
    "apps.members.apps.MembersConfig",
    "apps.tcc.apps.TccConfig",
]
AUTH_USER_MODEL = "tcc.User"

# ──────────────────────────────
# MIDDLEWARE - UPDATED (Remove JWT Middleware)
# ──────────────────────────────
MIDDLEWARE = [
    "config.middleware.AsyncMiddleware",
    "config.middleware.RequestIDMiddleware",
    "config.middleware.GlobalExceptionMiddleware",
    "config.middleware.DatabaseQueryLoggingMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "common.security.middleware.ApiSecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
ASGI_APPLICATION = "config.asgi.application"

CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
# ──────────────────────────────
# Templates
# ──────────────────────────────
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


# ──────────────────────────────
# Database - PostgreSQL
# ──────────────────────────────

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("DB_NAME"),
        "USER": env("DB_USER"),
        "PASSWORD": env("DB_PASSWORD", default=""),
        "HOST": env("DB_HOST", default="127.0.0.1"),
        "PORT": env("DB_PORT", default="5432"),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {
            "connect_timeout": 10,
        },
        "TEST": {
            "NAME": "test_tcc_db",
        },
    },
}

# ──────────────────────────────
# Auth & Password
# ──────────────────────────────
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"
    },
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ──────────────────────────────
# Internationalization
# ──────────────────────────────
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ──────────────────────────────
# Static & Media
# ──────────────────────────────

# Static files
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

STATICFILES_DIRS = [
    BASE_DIR / "static",
]

# Uploaded media
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# Django storage backends
STORAGES = {
    "default": {
        "BACKEND": env(
            "MEDIA_STORAGE_BACKEND",
            default="django.core.files.storage.FileSystemStorage",
        ),
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

# ──────────────────────────────
# REST Framework

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "common.jwt.jwtauth.JWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
        "rest_framework.authentication.TokenAuthentication",
    ],
    # Default: Require authentication for all endpoints
    # Override with @permission_classes([AllowAny]) for public endpoints
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    # Exception handling
    "EXCEPTION_HANDLER": "common.handlers.exception_handler",
    # Filtering
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    # Pagination
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    # Atomic security throttling (enabled in production)
    "DEFAULT_THROTTLE_CLASSES": ["common.security.throttling.SecurityThrottle"],
    "DEFAULT_THROTTLE_RATES": {},
    # Renderers and Parsers
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
        "rest_framework.renderers.BrowsableAPIRenderer",  # Optional: for browsable API
    ],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
        "rest_framework.parsers.FormParser",
        "rest_framework.parsers.MultiPartParser",
    ],
    # Response format
    "DATETIME_FORMAT": "%Y-%m-%dT%H:%M:%S.%fZ",
    "DATE_FORMAT": "%Y-%m-%d",
    # Error response
    "NON_FIELD_ERRORS_KEY": "errors",
    "COERCE_DECIMAL_TO_STRING": False,
}

# ──────────────────────────────
# JWT Configuration
# ──────────────────────────────

JWT_SECRET_KEY = env("JWT_SECRET_KEY", default="")
JWT_ALGORITHM = env("JWT_ALGORITHM", default="HS256").upper()

if JWT_ALGORITHM != "HS256":
    raise ValueError("Unsupported JWT algorithm. Only HS256 is currently supported.")

JWT_ACCESS_TOKEN_EXPIRY = env.int("JWT_ACCESS_EXPIRY", default=900)
JWT_REFRESH_TOKEN_EXPIRY = env.int("JWT_REFRESH_EXPIRY", default=604800)
JWT_RESET_TOKEN_EXPIRY = env.int("JWT_RESET_EXPIRY", default=1800)

for name, value in {
    "JWT_ACCESS_EXPIRY": JWT_ACCESS_TOKEN_EXPIRY,
    "JWT_REFRESH_EXPIRY": JWT_REFRESH_TOKEN_EXPIRY,
    "JWT_RESET_EXPIRY": JWT_RESET_TOKEN_EXPIRY,
}.items():
    if value <= 0:
        raise ValueError(f"{name} must be a positive integer.")

JWT_CONFIG = {
    "ACCESS_TOKEN_EXPIRY": JWT_ACCESS_TOKEN_EXPIRY,
    "REFRESH_TOKEN_EXPIRY": JWT_REFRESH_TOKEN_EXPIRY,
    "RESET_TOKEN_EXPIRY": JWT_RESET_TOKEN_EXPIRY,
    "ALGORITHM": JWT_ALGORITHM,
    "ISSUER": env("JWT_ISSUER", default="tcc-auth-service"),
    "AUDIENCE": env.list("JWT_AUDIENCE", default=["tcc-api"]),
    "PRIVATE_KEY": None,
    "PUBLIC_KEY": None,
    "SECRET_KEY": JWT_SECRET_KEY or None,
}

# ──────────────────────────────
# Browser Authentication Cookies
# ──────────────────────────────

AUTH_REFRESH_COOKIE_NAME = env(
    "AUTH_REFRESH_COOKIE_NAME",
    default="tcc_refresh",
)

AUTH_REFRESH_COOKIE_PATH = env(
    "AUTH_REFRESH_COOKIE_PATH",
    default="/api/v1/auth/",
)

AUTH_REFRESH_COOKIE_DOMAIN = env(
    "AUTH_REFRESH_COOKIE_DOMAIN",
    default=None,
)

AUTH_REFRESH_COOKIE_HTTPONLY = True

AUTH_REFRESH_COOKIE_SECURE = env.bool(
    "AUTH_REFRESH_COOKIE_SECURE",
    default=not DEBUG,
)

AUTH_REFRESH_COOKIE_SAMESITE = env(
    "AUTH_REFRESH_COOKIE_SAMESITE",
    default="Lax",
)

AUTH_REFRESH_COOKIE_MAX_AGE = JWT_REFRESH_TOKEN_EXPIRY

if AUTH_REFRESH_COOKIE_SAMESITE not in {"Strict", "Lax", "None"}:
    raise ValueError("Invalid AUTH_REFRESH_COOKIE_SAMESITE setting.")

if AUTH_REFRESH_COOKIE_SAMESITE == "None" and not AUTH_REFRESH_COOKIE_SECURE:
    raise ValueError("SameSite=None requires a Secure refresh cookie.")

# Verify keys are loaded
#     print(f"   Public key: {'Loaded' if JWT_PUBLIC_KEY else 'Missing'}")
# else:
#     print(f"✅ JWT keys loaded: {len(JWT_PRIVATE_KEY)} chars private, {len(JWT_PUBLIC_KEY)} chars public")

# ──────────────────────────────
# Cache (Redis / Async Ready)
# ──────────────────────────────
CACHE_BACKEND = env("CACHE_BACKEND", default="locmen")
REDIS_URL = env("REDIS_URL", default="redis://127.0.0.1:6379/0")
CACHE_DEFAULT_EXPIRE = env.int("CACHE_DEFAULT_EXPIRE", default=300)

if CACHE_BACKEND == "locmen":
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "tcc-cache",
            "TIMEOUT": 300,
            "OPTIONS": {"MAX_ENTRIES": 1000, "CULL_FREQUENCY": 3},
        },
        "sessions": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        },
    }

    # Use cache for sessions when Redis is available
    SESSION_ENGINE = "django.contrib.sessions.backends.cache"
    SESSION_CACHE_ALIAS = "default"

else:
    # fallback local memory cache (useful for development)
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "unique-snowflake",
            "TIMEOUT": CACHE_DEFAULT_EXPIRE,
        }
    }

    # Use database for sessions when using locmem cache
    SESSION_ENGINE = "django.contrib.sessions.backends.db"

# ──────────────────────────────
# CORS
# ──────────────────────────────
CORS_ALLOW_ALL_ORIGINS = env.bool("CORS_ALLOW_ALL", default=False)
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])
CORS_ALLOW_CREDENTIALS = True
# Allow the explicit browser cookie transport only for configured CORS origins.
CORS_ALLOW_HEADERS = (*default_headers, "x-auth-transport")
CORS_EXPOSE_HEADERS = ["X-Request-ID", "Retry-After"]
CORS_URLS_REGEX = r"^/api/.*$"
CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS

# ──────────────────────────────
# Crispy Forms
# ──────────────────────────────
CRISPY_ALLOWED_TEMPLATE_PACKS = "bootstrap5"
CRISPY_TEMPLATE_PACK = "bootstrap5"

# ──────────────────────────────
# Email
# ──────────────────────────────
EMAIL_BACKEND = env(
    "EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend"
)
EMAIL_HOST = env("EMAIL_HOST", default="localhost")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="webmaster@localhost")

# ──────────────────────────────
# Logging (Enhanced)
# ──────────────────────────────
LOGS_DIR = BASE_DIR / "logs"
if os.environ.get("DJANGO_SETTINGS_MODULE") not in {
    "config.settings.prod",
    "config.settings.deploy",
    "config.settings.vercel",
}:
    LOGS_DIR.mkdir(exist_ok=True)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "structured": {
            "format": '{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s"}'
        },
        "detailed": {
            "format": "%(asctime)s %(levelname)s %(name)s [%(module)s:%(funcName)s] %(message)s"
        },
        "with_request_id": {
            "format": '{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s","req":"%(request_id)s"}'
        },
    },
    "filters": {
        # We'll add the request_id filter back once the middleware is working
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "structured",  # Using simple format without request_id for now
        },
        "file": {
            "class": "logging.handlers.RotatingFileHandler",
            "filename": LOGS_DIR / "app.log",
            "maxBytes": 10 * 1024 * 1024,
            "backupCount": 10,
            "formatter": "structured",  # Using simple format without request_id for now
        },
        "error_file": {
            "class": "logging.handlers.RotatingFileHandler",
            "filename": LOGS_DIR / "errors.log",
            "level": "ERROR",
            "maxBytes": 10 * 1024 * 1024,
            "backupCount": 10,
            "formatter": "detailed",  # Using simple format without request_id for now
        },
        "db_file": {
            "class": "logging.handlers.RotatingFileHandler",
            "filename": LOGS_DIR / "database.log",
            "level": "INFO",
            "maxBytes": 10 * 1024 * 1024,
            "backupCount": 5,
            "formatter": "structured",  # Using simple format without request_id for now
        },
    },
    "loggers": {
        "django": {
            "handlers": ["console", "file"],
            "level": "INFO",
            "propagate": False,
        },
        "django.request": {
            "handlers": ["error_file"],
            "level": "ERROR",
            "propagate": False,
        },
        "django.db.backends": {
            "handlers": ["db_file"],
            "level": "INFO",
            "propagate": False,
        },
        "db": {"handlers": ["db_file", "console"], "level": "INFO", "propagate": False},
        "api": {"handlers": ["console", "file"], "level": "INFO", "propagate": False},
    },
    "root": {"handlers": ["console"], "level": "INFO"},
}

# ──────────────────────────────
# Async and Event Loop Configuration
# ──────────────────────────────
# ASYNC_MODE = env.bool('ASYNC_MODE', default=True)
# ASYNC_DB_BACKEND = env.str('ASYNC_DB_BACKEND', default='aiomysql')
# ASYNC_POOL_SIZE = env.int('ASYNC_POOL_SIZE', default=10)
# ASYNC_TIMEOUT = env.int('ASYNC_TIMEOUT', default=30)

# ──────────────────────────────
# Snowflake ID Configuration
# ──────────────────────────────
SNOWFLAKE_DATACENTER_ID = env.int("SNOWFLAKE_DATACENTER_ID", default=1)
SNOWFLAKE_MACHINE_ID = env.int("SNOWFLAKE_MACHINE_ID", default=1)
SNOWFLAKE_EPOCH = env.int("SNOWFLAKE_EPOCH", default=1672531200000)

# ──────────────────────────────
# Application Constants
# ──────────────────────────────
MAX_FILE_UPLOAD_SIZE = env.int("MAX_FILE_UPLOAD_SIZE", default=10)
DEFAULT_PAGE_SIZE = env.int("DEFAULT_PAGE_SIZE", default=20)

# ──────────────────────────────
# Security Settings
# ──────────────────────────────
SECURE_HSTS_SECONDS = env.int("SECURE_HSTS_SECONDS", default=0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = env.bool(
    "SECURE_HSTS_INCLUDE_SUBDOMAINS", default=False
)
SECURE_HSTS_PRELOAD = env.bool("SECURE_HSTS_PRELOAD", default=False)
SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=False)
SESSION_COOKIE_SECURE = env.bool("SESSION_COOKIE_SECURE", default=False)
CSRF_COOKIE_SECURE = env.bool("CSRF_COOKIE_SECURE", default=False)
SECURE_BROWSER_XSS_FILTER = env.bool("SECURE_BROWSER_XSS_FILTER", default=True)
SECURE_CONTENT_TYPE_NOSNIFF = env.bool("SECURE_CONTENT_TYPE_NOSNIFF", default=True)
X_FRAME_OPTIONS = env("X_FRAME_OPTIONS", default="DENY")

# Shared security store is independent of the application cache.
TCC_SECURITY_LIMITS_ENABLED = env.bool("TCC_SECURITY_LIMITS_ENABLED", default=False)
TCC_SECURITY_REDIS_URL = env("TCC_SECURITY_REDIS_URL", default="")
TCC_VERCEL_CLIENT_IP = False
TCC_TURNSTILE_REQUIRED = env.bool("TCC_TURNSTILE_REQUIRED", default=False)
TCC_TURNSTILE_SECRET = env("TCC_TURNSTILE_SECRET", default="")
TCC_TURNSTILE_HOSTNAMES = env.list("TCC_TURNSTILE_HOSTNAMES", default=[])
TCC_MAX_JSON_BYTES = env.int("TCC_MAX_JSON_BYTES", default=2 * 1024 * 1024)
TCC_MAX_MULTIPART_BYTES = env.int("TCC_MAX_MULTIPART_BYTES", default=12 * 1024 * 1024)
if min(TCC_MAX_JSON_BYTES, TCC_MAX_MULTIPART_BYTES) <= 0:
    raise ValueError("Security request size limits must be positive.")
DATA_UPLOAD_MAX_MEMORY_SIZE = TCC_MAX_JSON_BYTES
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
