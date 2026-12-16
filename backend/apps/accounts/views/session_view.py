from uuid import UUID

from django.db import transaction
from django.db.models import Min
from django.utils import timezone
from rest_framework.exceptions import (
    AuthenticationFailed,
    NotFound,
    PermissionDenied,
    ValidationError,
)
from rest_framework.response import Response

from apps.accounts.models.users import User
from apps.accounts.models.security_event import SecurityEvent
from apps.accounts.services.security_event_service import record_security_event
from apps.accounts.serializers.staff_serializer import STAFF_ROLE_CODES
from apps.accounts.views.authentication_view import AuthenticationResponseView
from apps.accounts.views.profile_view import CanManageOwnProfile
from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService
from apps.tcc.models.refresh_token import RefreshToken
from common.jwt.jwtauth import JWTAuthentication


def active_records(user, now):
    return RefreshToken.objects.filter(
        user=user, consumed_at__isnull=True, revoked_at__isnull=True, expires_at__gt=now
    )


class SessionView(AuthenticationResponseView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [CanManageOwnProfile]

    def locked_context(self, request):
        # User-first lock matches login, refresh, password change and logout.
        user = User.objects.select_for_update().filter(pk=request.user.pk).first()
        if (
            user is None
            or not user.is_active
            or not user.role_assignments.filter(
                revoked_at__isnull=True, role__code__in=STAFF_ROLE_CODES
            ).exists()
        ):
            raise PermissionDenied("An active staff account is required.")
        try:
            current = UUID(str(request.session_id))
        except (AttributeError, ValueError, TypeError):
            raise AuthenticationFailed("Authentication session is missing.") from None
        now = timezone.now()
        active = active_records(user, now)
        if not active.filter(session_id=current).exists():
            raise AuthenticationFailed("Authentication session is no longer active.")
        return user, current, active, now

    def revoke(self, user, ids, now, *, bulk=False):
        if ids:
            RefreshToken.objects.filter(
                user=user, session_id__in=ids, revoked_at__isnull=True
            ).update(revoked_at=now)
            AuditService.record_event(
                actor=user,
                entity_type="User",
                entity_id=user.pk,
                action=AuditLog.Action.UPDATE,
                after_data={
                    "operation": "remote_sessions_ended",
                    "sessions_ended": len(ids),
                },
            )
            record_security_event(
                user,
                (
                    SecurityEvent.Kind.OTHER_SESSIONS_REVOKED
                    if bulk
                    else SecurityEvent.Kind.SESSION_REVOKED
                ),
                count=len(ids),
            )
        return Response({"revoked_sessions": len(ids)})


class PersonalSessionsView(SessionView):
    @transaction.atomic
    def get(self, request):
        user, current, active, _ = self.locked_context(request)
        # One entry per session, not one per rotating refresh token.
        records = list(
            active.order_by("session_id", "-created_at", "-id").distinct("session_id")
        )
        starts = dict(
            RefreshToken.objects.filter(
                user=user, session_id__in=[r.session_id for r in records]
            )
            .order_by()
            .values("session_id")
            .annotate(first=Min("created_at"))
            .values_list("session_id", "first")
        )
        records.sort(
            key=lambda row: (row.session_id == current, row.created_at), reverse=True
        )
        return Response(
            {
                "sessions": [
                    {
                        "id": str(row.session_id),
                        "current": row.session_id == current,
                        "browser": row.browser,
                        "operating_system": row.operating_system,
                        "started_at": row.session_started_at or starts[row.session_id],
                        "last_issued_at": row.created_at,
                        "expires_at": row.expires_at,
                    }
                    for row in records
                ]
            }
        )


class PersonalSessionView(SessionView):
    @transaction.atomic
    def delete(self, request, session_id):
        user, current, active, now = self.locked_context(request)
        if session_id == current:
            raise ValidationError("Use Logout to end your current session.")
        if not active.filter(session_id=session_id).exists():
            raise NotFound("Session not found.")
        return self.revoke(user, [session_id], now)


class OtherSessionsView(SessionView):
    @transaction.atomic
    def delete(self, request):
        user, current, active, now = self.locked_context(request)
        ids = list(
            active.exclude(session_id=current)
            .order_by()
            .values_list("session_id", flat=True)
            .distinct()
        )
        return self.revoke(user, ids, now, bulk=True)
