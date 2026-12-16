"""Production diagnostic logging privacy tests."""

import json
import logging
import sys
from uuid import uuid4

from config.production_logging import SafeJSONFormatter


def test_sensitive_messages_are_excluded():
    formatter = SafeJSONFormatter()

    try:
        raise ValueError("synthetic_private_exception")
    except ValueError:
        record = logging.LogRecord(
            name="tcc.test",
            level=logging.ERROR,
            pathname=__file__,
            lineno=20,
            msg="Password=%s",
            args=("synthetic_private_password",),
            exc_info=sys.exc_info(),
        )

    record.request_id = str(uuid4())
    record.status_code = 500

    output = formatter.format(record)
    event = json.loads(output)

    assert "synthetic_private_password" not in output
    assert "synthetic_private_exception" not in output
    assert "Traceback" not in output

    assert event["level"] == "ERROR"
    assert event["exception_type"] == "ValueError"
    assert event["request_id"] == record.request_id
    assert event["status_code"] == 500


def test_invalid_request_id_is_excluded():
    formatter = SafeJSONFormatter()

    record = logging.LogRecord(
        name="tcc.test",
        level=logging.WARNING,
        pathname=__file__,
        lineno=40,
        msg="Synthetic warning",
        args=(),
        exc_info=None,
    )

    record.request_id = "synthetic_private_identifier"

    output = formatter.format(record)
    event = json.loads(output)

    assert "request_id" not in event
    assert record.request_id not in output
