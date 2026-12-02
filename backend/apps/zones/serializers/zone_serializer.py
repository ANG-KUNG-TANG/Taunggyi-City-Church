from rest_framework import serializers

from apps.zones.models.zones import Zone, ZoneLeaderAssignment
from apps.accounts.models.users import User


class ZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Zone
        fields = [
            "id",
            "name",
            "description",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "is_active",
            "created_at",
            "updated_at",
        ]


class ZoneLeaderAssignmentSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    assigned_by_email = serializers.EmailField(
        source="assigned_by.email",
        read_only=True,
    )

    class Meta:
        model = ZoneLeaderAssignment
        fields = [
            "id",
            "zone",
            "user",
            "user_email",
            "assigned_by",
            "assigned_by_email",
            "effective_from",
            "effective_to",
            "created_at",
        ]
        read_only_fields = fields


class ZoneLeaderAssignmentCreateSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()

    effective_from = serializers.DateTimeField(required=False)

    effective_to = serializers.DateTimeField(
        required=False,
        allow_null=True,
    )

    def validate(self, attrs):
        effective_from = attrs.get("effective_from")
        effective_to = attrs.get("effective_to")

        if (
            effective_from is not None
            and effective_to is not None
            and effective_to <= effective_from
        ):
            raise serializers.ValidationError(
                {
                    "effective_to": (
                        "Effective end date must be later than " "effective start date."
                    )
                }
            )

        return attrs


class EligibleZoneLeaderSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
        ]
        read_only_fields = fields
