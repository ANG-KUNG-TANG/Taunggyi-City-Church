"""Optional login challenge; enforce only once browser integration is deployed."""
import json
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings
from rest_framework.exceptions import PermissionDenied

from common.security.rate_limits import CounterUnavailable, claim_challenge
from common.security.throttling import SecurityUnavailable


def verify_login_challenge(token):
    if not settings.TCC_TURNSTILE_REQUIRED:
        return
    if not isinstance(token, str) or not 1 <= len(token) <= 2048:
        raise PermissionDenied("Bot challenge verification failed.")
    request = Request(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        data=urlencode({"secret": settings.TCC_TURNSTILE_SECRET,
                        "response": token}).encode(),
        method="POST",
    )
    try:
        with urlopen(request, timeout=4) as response:
            result = json.loads(response.read(16384))
        if not isinstance(result, dict):
            raise ValueError
    except (URLError, OSError, ValueError):
        raise SecurityUnavailable() from None
    if (result.get("success") is not True
            or result.get("hostname") not in settings.TCC_TURNSTILE_HOSTNAMES
            or result.get("action") != "login"):
        raise PermissionDenied("Bot challenge verification failed.")
    try:
        accepted = claim_challenge(token)
    except CounterUnavailable:
        raise SecurityUnavailable() from None
    if not accepted:
        raise PermissionDenied("Bot challenge verification failed.")
