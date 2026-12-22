"""DRF identity-aware limits, layered on top of pre-auth IP protection."""
from rest_framework.exceptions import APIException, Throttled
from rest_framework.throttling import BaseThrottle

from common.security.rate_limits import CounterUnavailable, client_ip, consume


class SecurityUnavailable(APIException):
    status_code = 503
    default_detail = "Security service temporarily unavailable."
    default_code = "SECURITY_SERVICE_UNAVAILABLE"


def enforce(scope, identity, limit, seconds):
    try:
        wait = consume(scope, identity, limit, seconds)
    except CounterUnavailable:
        raise SecurityUnavailable() from None
    if wait:
        raise Throttled(wait=wait)


def endpoint_quota(path, method):
    path = path.rstrip("/") + "/"
    if "/reports/" in path:
        return ("report", 10, 60)
    if path.startswith("/api/v1/members/") and method == "GET":
        return ("member-read", 60, 60)
    if method not in {"GET", "HEAD", "OPTIONS"}:
        if path.startswith("/api/v1/finance/"):
            if path.endswith("/authorise/"):
                return ("finance-authorise", 10, 60)
            return ("finance-write", 30, 60)
        if path.startswith("/api/v1/attendance/"):
            return ("attendance-write", 60, 60)
        if path.startswith("/api/v1/media/") or path.endswith("/profile/photo/"):
            return ("upload", 10, 60)
    return None


class SecurityThrottle(BaseThrottle):
    def allow_request(self, request, view):
        if request.method == "OPTIONS":
            return True
        if request.user and request.user.is_authenticated:
            identity = str(request.user.pk)
            enforce("staff-api", identity, 300, 60)
            quota = endpoint_quota(request.path_info, request.method)
            if quota:
                scope, limit, seconds = quota
                enforce(scope, identity, limit, seconds)
        else:
            enforce("anonymous-api", client_ip(request), 60, 60)
        return True
