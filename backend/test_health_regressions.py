"""Operational endpoint regression tests without production database access."""

from unittest.mock import MagicMock, patch

import pytest
from django.db import OperationalError
from django.test import RequestFactory, override_settings
from django.urls import reverse

from apps.tcc.api.health_views import _database_ready, health_ready

MODULE = "apps.tcc.api.health_views"


@override_settings(TCC_SECURITY_LIMITS_ENABLED=False, SECURE_SSL_REDIRECT=False)
def test_liveness_without_database(client):
    with patch(f"{MODULE}.connections") as connections:
        response = client.get(reverse("health-live"))
    connections.__getitem__.assert_not_called()
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert response["Cache-Control"] == "no-store"
    assert response["X-Request-ID"]


@pytest.mark.parametrize(
    "ready,code,status", [(True, 200, "ok"), (False, 503, "unavailable")]
)
@override_settings(TCC_SECURITY_LIMITS_ENABLED=False, SECURE_SSL_REDIRECT=False)
def test_readiness_contract(client, ready, code, status):
    with patch(f"{MODULE}._database_ready", return_value=ready):
        response = client.get(reverse("health-ready"))
    assert response.status_code == code
    assert response.json() == {"status": status}
    assert response["Cache-Control"] == "no-store"


@override_settings(TCC_SECURITY_LIMITS_ENABLED=False, SECURE_SSL_REDIRECT=False)
def test_database_failure_is_sanitized(client, caplog):
    marker = "PRIVATE_DATABASE_TEST_MARKER"
    with patch(f"{MODULE}._database_ready", side_effect=OperationalError(marker)):
        response = client.get(reverse("health-ready"))
    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}
    assert marker not in response.content.decode()
    assert marker not in caplog.text


@pytest.mark.parametrize("name", ["health-live", "health-ready"])
@override_settings(TCC_SECURITY_LIMITS_ENABLED=False, SECURE_SSL_REDIRECT=False)
def test_head(client, name):
    with patch(f"{MODULE}._database_ready", return_value=True):
        response = client.head(reverse(name))
    assert response.status_code == 200
    assert response.content == b""
    assert response["Cache-Control"] == "no-store"


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
def test_unsupported_methods_do_not_probe(method):
    request = RequestFactory().generic(method, "/api/v1/health/ready/")
    with patch(f"{MODULE}._database_ready") as probe:
        response = health_ready(request)
    probe.assert_not_called()
    assert response.status_code == 405
    assert response["Allow"] == "GET, HEAD"
    assert response["Cache-Control"] == "no-store"


@pytest.mark.parametrize("failure", [False, True])
def test_private_connection_cleanup_and_settings(failure):
    class Wrapper:
        settings_dict = {"OPTIONS": {"connect_timeout": 10, "sslmode": "verify-full"}}

    original = Wrapper()
    probe = MagicMock()
    cursor = probe.cursor.return_value.__enter__.return_value
    cursor.fetchone.return_value = (1,)
    if failure:
        cursor.execute.side_effect = OperationalError("test failure")
    with patch(f"{MODULE}.connections", {"default": original}):
        with patch.object(Wrapper, "__new__", return_value=probe) as create:
            if failure:
                with pytest.raises(OperationalError):
                    _database_ready()
            else:
                assert _database_ready()
    config = create.call_args.args[1]
    assert config["OPTIONS"]["connect_timeout"] == 5
    assert config["OPTIONS"]["sslmode"] == "verify-full"
    assert original.settings_dict["OPTIONS"]["connect_timeout"] == 10
    probe.close.assert_called_once()
    if not failure:
        cursor.execute.assert_any_call("SELECT 1")
