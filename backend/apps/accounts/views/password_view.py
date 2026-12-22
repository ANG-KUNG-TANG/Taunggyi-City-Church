from collections.abc import Mapping

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from apps.accounts.models.users import User
from apps.accounts.models.security_event import SecurityEvent
from apps.accounts.services.security_event_service import record_security_event
from apps.accounts.serializers.staff_serializer import (
    STAFF_ROLE_CODES,
    StrictSerializer,
)
from apps.accounts.views.authentication_view import AuthenticationResponseView
from apps.accounts.views.profile_view import CanManageOwnProfile
from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService
from apps.tcc.models.refresh_token import RefreshToken
from common.jwt.jwt_backend import JWTBackend
from common.jwt.jwtauth import JWTAuthentication
from common.security.throttling import SecurityThrottle, enforce


class PasswordChangeThrottle(UserRateThrottle):
    scope = "personal_password_change"
    rate = "5/min"

    def allow_request(self, request, view):
        if settings.TCC_SECURITY_LIMITS_ENABLED:
            enforce("password-change", str(request.user.pk), 5, 60)
            return True
        return super().allow_request(request, view)


class PasswordChangeSerializer(StrictSerializer):
    current_password = serializers.CharField(
        write_only=True, trim_whitespace=False, max_length=4096
    )
    new_password = serializers.CharField(
        write_only=True, trim_whitespace=False, min_length=12, max_length=128
    )
    confirm_password = serializers.CharField(
        write_only=True, trim_whitespace=False, max_length=128
    )

    def to_internal_value(self, data):
        if isinstance(data, Mapping):
            for field in self.fields:
                if field in data and not isinstance(data[field], str):
                    raise serializers.ValidationError({field: "Expected a string."})
        return super().to_internal_value(data)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "The new passwords do not match."}
            )
        if attrs["new_password"] == attrs["current_password"]:
            raise serializers.ValidationError(
                {"new_password": "Choose a different password."}
            )
        return attrs


class PasswordChangeView(AuthenticationResponseView):
    """Change only the authenticated staff member's password and revoke all JWT sessions."""

    authentication_classes = [JWTAuthentication]
    permission_classes = [CanManageOwnProfile]
    throttle_classes = [SecurityThrottle, PasswordChangeThrottle]
    http_method_names = ["post", "options"]

    @transaction.atomic
    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data

        # Use the same user-first lock order as login, refresh and lifecycle changes.
        user = User.objects.select_for_update().filter(pk=request.user.pk).first()
        if (
            user is None
            or not user.is_active
            or not user.role_assignments.filter(
                revoked_at__isnull=True, role__code__in=STAFF_ROLE_CODES
            ).exists()
        ):
            raise PermissionDenied("An active staff account is required.")

        session_id = getattr(request, "session_id", None)
        if not session_id or not JWTBackend.get_instance().is_session_active_sync(
            str(user.pk), session_id
        ):
            raise AuthenticationFailed("Authentication session is no longer active.")

        if not user.check_password(values["current_password"]):
            raise serializers.ValidationError(
                {"current_password": "The current password is incorrect."}
            )
        try:
            validate_password(values["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.messages}) from exc

        user.set_password(values["new_password"])
        user.save(update_fields=["password"])
        RefreshToken.objects.filter(user=user, revoked_at__isnull=True).update(
            revoked_at=timezone.now()
        )
        AuditService.record_event(
            actor=user,
            entity_type="User",
            entity_id=user.pk,
            action=AuditLog.Action.UPDATE,
            after_data={"operation": "password_changed", "sessions_revoked": True},
        )
        record_security_event(user, SecurityEvent.Kind.PASSWORD_CHANGED)
        # Do not clear a shared browser cookie in this response: a concurrent tab
        # may already have a newer session. All old refresh records are revoked.
        return Response({"detail": "Password changed. Sign in again."})
