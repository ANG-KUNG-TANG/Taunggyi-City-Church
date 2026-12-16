import json
import logging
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
                cause = getattr(exc, "__cause__", None)
                sqlstate = getattr(cause, "sqlstate", None) or getattr(cause, "pgcode", None)
                if isinstance(sqlstate, str) and len(sqlstate) == 5 and sqlstate.isascii() and sqlstate.isalnum():
                    event["sqlstate"] = sqlstate

        return json.dumps(event, ensure_ascii=False)
