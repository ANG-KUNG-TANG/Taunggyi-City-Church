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

        return json.dumps(event, ensure_ascii=False)
