from rest_framework import serializers

from apps.accounts.models.user_role import UserRole
from apps.accounts.serializers.staff_serializer import (
    STAFF_ROLE_CODES,
    StrictSerializer,
)


class StaffStatusSerializer(StrictSerializer):
    is_active = serializers.BooleanField()


class StaffRoleChangeSerializer(StrictSerializer):
    action = serializers.ChoiceField(
        choices=("assign", "revoke"),
    )

    role = serializers.ChoiceField(
        choices=STAFF_ROLE_CODES,
    )


class StaffRoleHistorySerializer(serializers.ModelSerializer):
    role = serializers.CharField(
        source="role.code",
        read_only=True,
    )

    assigned_by_id = serializers.UUIDField(
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = UserRole

        fields = (
            "id",
            "role",
            "assigned_by_id",
            "assigned_at",
            "revoked_at",
        )

        read_only_fields = fields
