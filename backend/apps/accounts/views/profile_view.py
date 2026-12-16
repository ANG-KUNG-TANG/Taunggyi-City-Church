import re

from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models.users import User
from apps.accounts.permissions.role_permission import HasActiveRole
from apps.accounts.serializers.staff_serializer import (
    STAFF_ROLE_CODES,
    StrictSerializer,
)
from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService


class CanManageOwnProfile(HasActiveRole):
    allowed_roles = STAFF_ROLE_CODES


class PersonalProfileUpdateSerializer(StrictSerializer):
    first_name = serializers.CharField(max_length=150, allow_blank=True, required=False)
    last_name = serializers.CharField(max_length=150, allow_blank=True, required=False)
    display_name = serializers.CharField(
        max_length=150, allow_blank=True, required=False
    )
    phone_number = serializers.CharField(
        max_length=40, allow_blank=True, required=False
    )
    biography = serializers.CharField(max_length=500, allow_blank=True, required=False)

    def validate_phone_number(self, value):
        if value and (
            not re.fullmatch(r"\+?[0-9(). -]+", value)
            or not 3 <= sum(character.isdigit() for character in value) <= 20
        ):
            raise serializers.ValidationError("Enter a valid phone number.")
        return value

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError(
                "At least one editable field is required."
            )
        return attrs


def profile_data(user):
    return {
        "id": str(user.pk),
        "first_name": user.first_name,
        "last_name": user.last_name,
        "display_name": user.display_name,
        "phone_number": user.phone_number,
        "biography": user.biography,
        "created_at": user.created_at.isoformat(),
        "is_active": user.is_active,
    }


def name_snapshot(user):
    return {"first_name": user.first_name, "last_name": user.last_name}


class PersonalProfileView(APIView):
    """Read or update only the authenticated staff member's personal information."""

    permission_classes = [CanManageOwnProfile]
    http_method_names = ["get", "patch", "head", "options"]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response

    def get(self, request):
        return Response(profile_data(request.user))

    @transaction.atomic
    def patch(self, request):
        serializer = PersonalProfileUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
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

        before = name_snapshot(user)
        private_fields = ("display_name", "phone_number", "biography")
        previous_presence = {
            field: bool(getattr(user, field)) for field in private_fields
        }
        changed = []
        for field, value in serializer.validated_data.items():
            if getattr(user, field) != value:
                setattr(user, field, value)
                changed.append(field)
        if changed:
            user.save(update_fields=changed)
            after = name_snapshot(user)
            for field in private_fields:
                if field in changed:
                    before[f"{field}_present"] = previous_presence[field]
                    after[f"{field}_present"] = bool(getattr(user, field))
            if any(field in changed for field in private_fields):
                after["personal_fields_changed"] = [
                    field for field in private_fields if field in changed
                ]
            AuditService.record_event(
                actor=user,
                entity_type="User",
                entity_id=user.pk,
                action=AuditLog.Action.UPDATE,
                before_data=before,
                after_data=after,
            )
        return Response(profile_data(user))
