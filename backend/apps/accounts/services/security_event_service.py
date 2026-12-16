"""Private account activity, separate from immutable administrative audit logs."""

from datetime import timedelta

from django.db.models import F
from django.utils import timezone

from apps.accounts.models.security_event import SecurityEvent

RETENTION_DAYS = 90
BROWSERS = {"Chrome", "Firefox", "Safari", "Edge", "Opera"}
SYSTEMS = {"macOS", "Windows", "Linux", "iOS", "Android", "ChromeOS"}


def record_security_event(user, kind, *, browser="", operating_system="", count=1):
    """Caller holds the user row lock and an atomic transaction."""
    browser = browser if browser in BROWSERS else ""
    operating_system = operating_system if operating_system in SYSTEMS else ""
    if kind == SecurityEvent.Kind.LOGIN_FAILED:
        recent = SecurityEvent.objects.filter(
            user=user,
            kind=kind,
            browser=browser,
            operating_system=operating_system,
            occurred_at__gte=timezone.now() - timedelta(minutes=1),
        ).first()
        if recent is not None:
            SecurityEvent.objects.filter(pk=recent.pk).update(count=F("count") + 1)
            return
    SecurityEvent.objects.create(
        user=user,
        kind=kind,
        browser=browser,
        operating_system=operating_system,
        count=count,
    )
