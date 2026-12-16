from collections.abc import Mapping

from django.db import transaction
from rest_framework.exceptions import (
    AuthenticationFailed,
    PermissionDenied,
    ValidationError,
)
from rest_framework.parsers import JSONParser
from rest_framework.response import Response

from apps.accounts.models.users import User
from apps.accounts.serializers.staff_serializer import STAFF_ROLE_CODES
from apps.accounts.views.authentication_view import AuthenticationResponseView
from apps.accounts.views.profile_view import CanManageOwnProfile
from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService
from common.jwt.jwt_backend import JWTBackend
from common.jwt.jwtauth import JWTAuthentication


CHOICES = {
    "workspace_theme": {"light", "dark", "system"},
    "workspace_density": {"compact", "comfortable"},
}
FLAGS = (
    "sidebar_collapsed",
    "reduce_motion",
    "notify_announcements",
    "notify_activities",
    "notify_administration",
)
FIELDS = (*CHOICES, *FLAGS)


def snapshot(user):
    return {field: getattr(user, field) for field in FIELDS}


def data(user):
    return {"id": str(user.pk), **snapshot(user)}


class WorkspacePreferenceView(AuthenticationResponseView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [CanManageOwnProfile]
    parser_classes = [JSONParser]
    http_method_names = ["get", "patch", "head", "options"]

    def get(self, request):
        return Response(data(request.user))

    @transaction.atomic
    def patch(self, request):
        payload = request.data
        if (
            not isinstance(payload, Mapping)
            or not payload
            or set(payload) - set(FIELDS)
        ):
            raise ValidationError(
                "Expected only supported workspace preference fields."
            )
        for field, value in payload.items():
            if field in CHOICES:
                if not isinstance(value, str) or value not in CHOICES[field]:
                    raise ValidationError({field: "Unsupported preference."})
            elif type(value) is not bool:
                raise ValidationError({field: "Expected a boolean."})
        user = (
            User.objects.select_for_update()
            .filter(pk=request.user.pk, is_active=True)
            .first()
        )
        if (
            user is None
            or not user.role_assignments.filter(
                revoked_at__isnull=True, role__code__in=STAFF_ROLE_CODES
            ).exists()
        ):
            raise PermissionDenied("An active staff account is required.")
        if not JWTBackend.get_instance().is_session_active_sync(
            str(user.pk), request.session_id
        ):
            raise AuthenticationFailed("Session is no longer active.")
        before = snapshot(user)
        changed = [field for field, value in payload.items() if before[field] != value]
        if changed:
            for field in changed:
                setattr(user, field, payload[field])
            user.save(update_fields=changed)
            AuditService.record_event(
                actor=user,
                entity_type="User",
                entity_id=user.pk,
                action=AuditLog.Action.UPDATE,
                before_data={field: before[field] for field in changed},
                after_data={field: getattr(user, field) for field in changed},
            )
        return Response(data(user))
