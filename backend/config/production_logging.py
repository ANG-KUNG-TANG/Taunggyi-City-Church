import json
import logging
import os
import re
from datetime import datetime, timezone
from uuid import UUID


class SafeJSONFormatter(logging.Formatter):
    """Emit restricted operational metadata."""

    def format(self, record):
        event = {
            "time": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "event": "application_log",
            "module": record.module,
            "line": record.lineno,
        }

        request_id = getattr(record, "request_id", None)

        if request_id:
            try:
                event["request_id"] = str(UUID(str(request_id)))
            except (ValueError, TypeError, AttributeError):
                pass

        status = getattr(record, "status_code", None)

        if type(status) is int and 100 <= status <= 599:
            event["status_code"] = status

        if record.exc_info and record.exc_info[0]:
            event["exception_type"] = record.exc_info[0].__name__
            # Only emit fixed diagnostic categories, never the exception
            # message, DSN, SQL, credentials or request data.
            exc = record.exc_info[1]
            if event["exception_type"] == "OperationalError":
                message = str(exc).lower()
                categories = (
                    ("certificate", "tls_certificate"),
                    ("sslrootcert", "tls_root_configuration"),
                    ("ssl", "tls_connection"),
                    ("channel binding", "channel_binding"),
                    ("password authentication failed", "authentication"),
                    ("endpoint id", "endpoint_routing"),
                    ("could not translate host", "dns"),
                    ("timeout", "timeout"),
                    ("timed out", "timeout"),
                    ("connection refused", "connection_refused"),
                    ("database", "database_connection"),
                )
                event["database_error_category"] = next(
                    (category for marker, category in categories if marker in message),
                    "unknown",
                )
            if event["exception_type"] in {
                "OperationalError",
                "ProgrammingError",
                "DatabaseError",
                "IntegrityError",
                "DataError",
                "InterfaceError",
            }:
                cause = getattr(exc, "__cause__", None)
                sqlstate = (
                    getattr(cause, "sqlstate", None)
                    or getattr(cause, "pgcode", None)
                    or getattr(exc, "sqlstate", None)
                    or getattr(exc, "pgcode", None)
                )
                if isinstance(sqlstate, str) and re.fullmatch(r"[0-9A-Z]{5}", sqlstate):
                    event["sqlstate"] = sqlstate
                    event["database_error_category"] = {
                        "42P01": "undefined_table",
                        "42703": "undefined_column",
                        "3F000": "invalid_schema",
                        "42501": "insufficient_privilege",
                        "28P01": "authentication",
                        "3D000": "invalid_database",
                    }.get(
                        sqlstate, event.get("database_error_category", "database_error")
                    )
                # Preview only: report the validated Neon hostname, not
                # the URL, database username, password, or query.
                if os.environ.get("VERCEL_ENV") == "preview":
                    host = os.environ.get("DB_HOST", "")
                    if re.fullmatch(r"ep-[a-z0-9.-]+\.neon\.tech", host):
                        event["preview_database_host"] = host

        return json.dumps(event, ensure_ascii=False)
