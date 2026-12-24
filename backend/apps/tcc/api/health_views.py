"""Minimal operational probes; no application data is returned."""

import logging
from copy import deepcopy

from django.db import DatabaseError, connections
from django.http import JsonResponse

logger = logging.getLogger(__name__)


def _response(request, status, code=200):
    response = JsonResponse({"status": status}, status=code)
    response["Cache-Control"] = "no-store"
    if request.method == "HEAD":
        response.content = b""
    return response


def _method_error(request):
    response = _response(request, "method_not_allowed", 405)
    response["Allow"] = "GET, HEAD"
    return response


def _database_ready():
    # A private wrapper avoids changing the application's shared settings
    # or closing a connection owned by another view or transaction.
    original = connections["default"]
    config = deepcopy(original.settings_dict)
    config["CONN_MAX_AGE"] = 0
    config["CONN_HEALTH_CHECKS"] = False
    options = config["OPTIONS"]
    options["connect_timeout"] = 5
    probe = original.__class__(config, alias="default")
    try:
        with probe.cursor() as cursor:
            # SET LOCAL works with transaction-mode PostgreSQL poolers.
            probe.set_autocommit(False)
            cursor.execute("SET LOCAL statement_timeout = '2000ms'")
            cursor.execute("SELECT 1")
            return cursor.fetchone() == (1,)
    finally:
        probe.close()


def health_live(request):
    if request.method not in ("GET", "HEAD"):
        return _method_error(request)
    return _response(request, "ok")


def health_ready(request):
    if request.method not in ("GET", "HEAD"):
        return _method_error(request)
    try:
        ready = _database_ready()
    except DatabaseError:
        logger.warning("Database readiness probe failed")
        ready = False
    if not ready:
        return _response(request, "unavailable", 503)
    return _response(request, "ok")
