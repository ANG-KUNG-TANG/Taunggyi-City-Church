import uuid

from django.conf import settings
from django.db import models


class SecurityEvent(models.Model):
    class Kind(models.TextChoices):
        LOGIN_SUCCESS = "login_success", "Successful sign-in"
        LOGIN_FAILED = "login_failed", "Failed sign-in"
        LOGOUT = "logout", "Signed out"
        PASSWORD_CHANGED = "password_changed", "Password changed"
        SESSION_REVOKED = "session_revoked", "Remote session revoked"
        OTHER_SESSIONS_REVOKED = "other_sessions_revoked", "Other sessions revoked"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="security_events",
    )
    kind = models.CharField(max_length=32, choices=Kind.choices)
    browser = models.CharField(max_length=20, blank=True, default="")
    operating_system = models.CharField(max_length=20, blank=True, default="")
    count = models.PositiveIntegerField(default=1)
    occurred_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        app_label = "tcc"
        db_table = "account_security_events"
        ordering = ["-occurred_at", "-id"]
        indexes = [
            models.Index(
                fields=["user", "-occurred_at", "-id"], name="sec_event_user_time_idx"
            ),
            models.Index(fields=["occurred_at"], name="sec_event_retention_idx"),
        ]
