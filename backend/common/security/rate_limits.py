"""Shared, atomic security quotas. Never fall back to process-local counters."""
from functools import lru_cache
from hashlib import sha256
from hmac import new as hmac_new
from ipaddress import ip_address, ip_network

from django.conf import settings
from redis import Redis
from redis.exceptions import RedisError

# A bounded fixed window starting at the first request, not extended by denials.
_SCRIPT = """
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current >= tonumber(ARGV[1]) then
    return math.max(1, redis.call('TTL', KEYS[1]))
end
if current == 0 then
    redis.call('SET', KEYS[1], 1, 'EX', ARGV[2])
else
    redis.call('INCR', KEYS[1])
end
return 0
"""


class CounterUnavailable(Exception):
    pass


@lru_cache(maxsize=4)
def client(url):
    return Redis.from_url(url, socket_connect_timeout=2, socket_timeout=2)


def key(scope, identity):
    digest = hmac_new(
        settings.SECRET_KEY.encode(), str(identity).encode(), sha256
    ).hexdigest()
    return f"tcc:security:v1:{scope}:{digest}"


def client_ip(request):
    # This mode is set only by the Vercel-specific settings module. In other
    # environments, never trust caller-supplied forwarding headers.
    if settings.TCC_VERCEL_CLIENT_IP:
        raw = request.META.get("HTTP_X_VERCEL_FORWARDED_FOR", "")
    else:
        raw = request.META.get("REMOTE_ADDR", "")
    try:
        address = ip_address(raw)
        if getattr(address, "ipv4_mapped", None):
            address = address.ipv4_mapped
        if address.version == 6:
            return str(ip_network(f"{address}/64", strict=False))
        return str(address)
    except ValueError:
        # Invalid or missing addresses share a conservative bucket.
        return "unknown"


def consume(scope, identity, limit, seconds):
    if not settings.TCC_SECURITY_LIMITS_ENABLED:
        return 0
    try:
        return int(client(settings.TCC_SECURITY_REDIS_URL).eval(
            _SCRIPT, 1, key(scope, identity), limit, seconds
        ))
    except (RedisError, ValueError, OSError):
        raise CounterUnavailable from None


def claim_challenge(token):
    """Prevent reuse even if provider-side replay detection is delayed."""
    try:
        return bool(client(settings.TCC_SECURITY_REDIS_URL).set(
            key("challenge", token), 1, nx=True, ex=300
        ))
    except (RedisError, ValueError, OSError):
        raise CounterUnavailable from None
