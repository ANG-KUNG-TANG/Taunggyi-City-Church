"""Regression tests for CodeQL exception disclosure findings."""

import asyncio
import json

import pytest
from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.test import RequestFactory
from pydantic import BaseModel
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.activities.views.activities_view import (
    _raise_service_error as activities_error,
)
from apps.announcements.views.announcement_views import (
    _raise_service_error as announcements_error,
)
from apps.attendance.views.session_view import (
    _raise_service_error as attendance_error,
)
from apps.content_media.views.media_views import (
    _raise_service_error as media_error,
)
from apps.finance.views.utils import raise_service_error as finance_error
from apps.members.views.member_views import (
    _raise_service_error as members_error,
)
from common.core_validators.decorators import validate_input
from common.handlers.exception_handler import exception_handler, get_error_details

SENSITIVE = "INTERNAL_TEST_MARKER_DO_NOT_DISCLOSE"

PUBLIC_PERMISSION_MESSAGE = "You do not have permission to perform this action."


@pytest.mark.parametrize(
    "handler",
    [
        activities_error,
        announcements_error,
        attendance_error,
        media_error,
        finance_error,
        members_error,
    ],
)
def test_service_permission_error_is_sanitized(handler):
    with pytest.raises(PermissionDenied) as captured:
        handler(DjangoPermissionDenied(SENSITIVE))

    assert SENSITIVE not in str(captured.value)
    assert captured.value.status_code == 403


@pytest.mark.parametrize(
    "handler",
    [
        activities_error,
        announcements_error,
        attendance_error,
        media_error,
        members_error,
    ],
)
def test_builtin_permission_error_is_sanitized(handler):
    with pytest.raises(PermissionDenied) as captured:
        handler(PermissionError(SENSITIVE))

    assert SENSITIVE not in str(captured.value)
    assert captured.value.status_code == 403


def test_permission_details_do_not_expose_internal_message():
    exception = PermissionDenied(SENSITIVE)
    response = Response({"detail": SENSITIVE}, status=403)

    details = get_error_details(exception, response)

    assert details == {"detail": PUBLIC_PERMISSION_MESSAGE}
    assert SENSITIVE not in str(details)


def test_permission_api_response_is_sanitized():
    request = RequestFactory().get("/api/v1/security-test/")

    response = exception_handler(
        PermissionDenied(SENSITIVE),
        {"request": request},
    )

    assert response.status_code == 403
    assert response.data["error"]["code"] == "PERMISSION_DENIED"
    assert response.data["error"]["message"] == PUBLIC_PERMISSION_MESSAGE
    assert SENSITIVE not in json.dumps(response.data, default=str)


class ExampleSchema(BaseModel):
    number: int


def test_validation_error_does_not_expose_input(caplog):
    @validate_input(ExampleSchema)
    async def view(request, **kwargs):
        raise AssertionError("Invalid input reached the view")

    request = RequestFactory().post("/")
    request.data = {"number": SENSITIVE}

    response = asyncio.run(view(request))
    body = json.loads(response.content)

    assert response.status_code == 422
    assert body["message"] == "Invalid input data"
    assert SENSITIVE not in response.content.decode()
    assert SENSITIVE not in caplog.text


def test_unexpected_validation_error_is_sanitized(caplog):
    @validate_input(ExampleSchema)
    async def view(request, **kwargs):
        raise RuntimeError(SENSITIVE)

    request = RequestFactory().post("/")
    request.data = {"number": 1}

    response = asyncio.run(view(request))
    body = json.loads(response.content)

    assert response.status_code == 400
    assert body["message"] == "Input validation failed"
    assert SENSITIVE not in response.content.decode()
    assert SENSITIVE not in caplog.text
