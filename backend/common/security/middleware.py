"""Pre-auth abuse limits and safe API response metadata."""
import logging

from django.http import JsonResponse
from django.utils.cache import add_never_cache_headers

from common.security.rate_limits import CounterUnavailable, client_ip, consume

logger = logging.getLogger("tcc.security")


class ApiSecurityMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path_info.rstrip("/") + "/"
        if not path.startswith("/api/"):
            return self.get_response(request)
        request.get_host()
        try:
            wait = 0
            if request.method != "OPTIONS":
                ip = client_ip(request)
                wait = consume("pre-auth", ip, 600, 60)
                if not wait and request.method == "POST":
                    if path == "/api/v1/auth/login/":
                        wait = consume("login-ip", ip, 20, 300)
                    elif path == "/api/v1/auth/refresh/":
                        wait = consume("refresh-ip", ip, 120, 60)
            if wait:
                response = self.error(request, 429, "RATE_LIMIT_EXCEEDED",
                                      "Too many requests.")
                response["Retry-After"] = str(wait)
            else:
                response = self.get_response(request)
        except CounterUnavailable:
            response = self.error(request, 503, "SECURITY_SERVICE_UNAVAILABLE",
                                  "Security service temporarily unavailable.")
        add_never_cache_headers(response)
        if response.status_code in {401, 403, 429, 503}:
            logger.warning("API security outcome", extra={
                "request_id": getattr(request, "id", None),
                "status_code": response.status_code,
            })
        return response

    @staticmethod
    def error(request, status, code, message):
        return JsonResponse({"error": {"code": code, "message": message},
                             "request_id": getattr(request, "id", None)},
                            status=status)
