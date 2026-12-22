"""Production configuration regression tests."""

import os
import secrets
import subprocess
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[2]


def deployment_environment():
    return {
        "PATH": os.environ.get("PATH", ""),
        "DJANGO_SETTINGS_MODULE": "config.settings.deploy",
        "DEBUG": "False",
        "SECRET_KEY": secrets.token_hex(48),
        "JWT_SECRET_KEY": secrets.token_hex(48),
        "DB_NAME": "tcc_rehearsal",
        "DB_USER": "test_only",
        "DB_PASSWORD": "test_only",
        "DB_HOST": "db",
        "DB_PORT": "5432",
        "DJANGO_ALLOWED_HOSTS": "localhost",
        "TCC_LOCAL_REHEARSAL": "true",
        "CACHE_BACKEND": "locmem",
        "TCC_SECURITY_REDIS_URL": "rediss://:test_only@redis:6379/1",
        "CORS_ALLOWED_ORIGINS": "",
    }


def run_configuration(environment, code):
    return subprocess.run(
        [sys.executable, "-c", code],
        cwd=BACKEND_DIR,
        env=environment,
        capture_output=True,
        text=True,
        timeout=30,
    )


@pytest.mark.parametrize(
    "module",
    [
        "config.settings.prod",
        "config.settings.deploy",
    ],
)
@pytest.mark.parametrize("rehearsal", [True, False])
def test_valid_deployment(module, rehearsal):
    environment = deployment_environment()
    environment["DJANGO_SETTINGS_MODULE"] = module

    if not rehearsal:
        environment.update(
            {
                "TCC_LOCAL_REHEARSAL": "false",
                "DJANGO_ALLOWED_HOSTS": "church.test",
                "DB_NAME": "tcc_production",
            }
        )

    result = run_configuration(
        environment,
        """
from django.conf import settings

assert settings.DEBUG is False
assert settings.CACHE_BACKEND == "locmem"

assert settings.CACHES["default"]["BACKEND"] == (
    "django.core.cache.backends.locmem.LocMemCache"
)

assert settings.SESSION_ENGINE == (
    "django.contrib.sessions.backends.db"
)

secure = not settings.TCC_LOCAL_REHEARSAL

assert settings.SECURE_SSL_REDIRECT == secure
assert settings.AUTH_REFRESH_COOKIE_SECURE == secure
assert settings.SESSION_COOKIE_SECURE == secure
assert settings.CSRF_COOKIE_SECURE == secure

assert settings.AUTH_REFRESH_COOKIE_HTTPONLY
assert settings.SESSION_COOKIE_HTTPONLY
assert not settings.CSRF_COOKIE_HTTPONLY

assert settings.AUTH_REFRESH_COOKIE_SAMESITE == "Lax"
assert settings.SECURE_HSTS_SECONDS == (
    31536000 if secure else 0
)

assert not settings.SECURE_HSTS_PRELOAD
assert not settings.CORS_ALLOW_ALL_ORIGINS
""",
    )

    assert result.returncode == 0, result.stderr


@pytest.mark.parametrize(
    "variable,value",
    [
        ("SECRET_KEY", None),
        ("JWT_SECRET_KEY", None),
        ("SECRET_KEY", "weak"),
        ("JWT_SECRET_KEY", "weak"),
        ("DEBUG", "True"),
        ("DJANGO_ALLOW_ASYNC_UNSAFE", "true"),
        ("DJANGO_ALLOWED_HOSTS", "*"),
        ("DB_NAME", "wrong_database"),
        ("DB_PASSWORD", None),
        ("TCC_LOCAL_REHEARSAL", "invalid"),
        ("CACHE_BACKEND", "unsupported"),
        ("CACHE_BACKEND", "redis"),
    ],
)
def test_invalid_deployment_rejected(variable, value):
    environment = deployment_environment()

    if value is None:
        environment.pop(variable, None)
    else:
        environment[variable] = value

    result = run_configuration(
        environment,
        "from django.conf import settings; print(settings.DEBUG)",
    )

    assert result.returncode != 0
    assert "ImproperlyConfigured" in result.stderr


def test_identical_signing_keys_rejected():
    environment = deployment_environment()
    environment["JWT_SECRET_KEY"] = environment["SECRET_KEY"]

    result = run_configuration(
        environment,
        "from django.conf import settings; print(settings.DEBUG)",
    )

    assert result.returncode != 0
    assert "ImproperlyConfigured" in result.stderr


def test_future_redis_configuration():
    environment = deployment_environment()

    environment.update(
        {
            "CACHE_BACKEND": "redis",
            "REDIS_URL": "redis://:test_only@redis:6379/0",
        }
    )

    result = run_configuration(
        environment,
        """
from django.conf import settings

assert settings.CACHES["default"]["BACKEND"] == (
    "django.core.cache.backends.redis.RedisCache"
)
""",
    )

    assert result.returncode == 0, result.stderr


def test_vercel_neon_configuration():
    environment = deployment_environment()

    for key in ("DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD", "DJANGO_ALLOWED_HOSTS"):
        environment.pop(key, None)

    environment.update(
        {
            "DJANGO_SETTINGS_MODULE": "config.settings.vercel",
            "TCC_LOCAL_REHEARSAL": "false",
            "PGHOST": "staging.example.neon.tech",
            "PGDATABASE": "tcc_staging",
            "PGUSER": "synthetic_user",
            "PGPASSWORD": "synthetic_password",
            "VERCEL_URL": "tcc-preview.vercel.app",
        }
    )

    result = run_configuration(
        environment,
        """
from django.conf import settings

db = settings.DATABASES["default"]

assert db["HOST"] == "staging.example.neon.tech"
assert db["NAME"] == "tcc_staging"
assert db["USER"] == "synthetic_user"
assert db["PASSWORD"] == "synthetic_password"
assert db["CONN_MAX_AGE"] == 0
assert db["OPTIONS"]["sslmode"] == "verify-full"
import os

sslrootcert = db["OPTIONS"]["sslrootcert"]
assert sslrootcert == "system" or (
    os.path.isabs(sslrootcert)
    and os.path.isfile(sslrootcert)
    and os.access(sslrootcert, os.R_OK)
)
assert db["DISABLE_SERVER_SIDE_CURSORS"]
assert settings.ALLOWED_HOSTS == ["tcc-preview.vercel.app"]
assert settings.SECURE_SSL_REDIRECT
assert settings.CACHE_BACKEND == "locmem"
""",
    )

    assert result.returncode == 0, result.stderr


def test_vercel_missing_neon_credentials_rejected():
    environment = deployment_environment()

    environment.update(
        {
            "DJANGO_SETTINGS_MODULE": "config.settings.vercel",
            "TCC_LOCAL_REHEARSAL": "false",
        }
    )

    result = run_configuration(
        environment,
        "from django.conf import settings; print(settings.DEBUG)",
    )

    assert result.returncode != 0
    assert "Missing Neon environment variable" in result.stderr
