from collections.abc import Mapping

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import serializers

from apps.accounts.models.role import Role


STAFF_ROLE_CODES = (
    "ZONE_LEADER",
    "PASTOR",
    "ADMINISTRATOR",
)


class StrictSerializer(serializers.Serializer):
    """Reject unexpected fields rather than silently accepting them."""

    def to_internal_value(self, data):
        if isinstance(data, Mapping):
            unknown = set(data.keys()) - set(self.fields.keys())

            if unknown:
                raise serializers.ValidationError(
                    {field: ["Unsupported field."] for field in sorted(unknown)}
                )

        return super().to_internal_value(data)


class StaffReadSerializer(serializers.ModelSerializer):
    roles = serializers.SerializerMethodField()

    class Meta:
        model = get_user_model()

        fields = (
            "id",
            "email",
            "first_name",
            "last_name",
            "is_active",
            "preferred_language",
            "created_at",
            "roles",
        )

        read_only_fields = fields

    def get_roles(self, obj):
        return sorted({assignment.role.code for assignment in obj.active_staff_roles})


class StaffCreateSerializer(StrictSerializer):
    email = serializers.EmailField(max_length=254)

    first_name = serializers.CharField(
        max_length=150,
        allow_blank=True,
        required=False,
        default="",
    )

    last_name = serializers.CharField(
        max_length=150,
        allow_blank=True,
        required=False,
        default="",
    )

    password = serializers.CharField(
        write_only=True,
        min_length=12,
        max_length=128,
        trim_whitespace=False,
    )

    roles = serializers.ListField(
        child=serializers.ChoiceField(
            choices=STAFF_ROLE_CODES,
        ),
        allow_empty=False,
        max_length=len(STAFF_ROLE_CODES),
    )

    def validate_email(self, value):
        return value.strip().lower()

    def validate_roles(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError("Duplicate role codes are not allowed.")

        return value

    def validate(self, attrs):
        candidate = get_user_model()(
            email=attrs["email"],
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )

        try:
            validate_password(
                attrs["password"],
                user=candidate,
            )

        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages}) from exc

        return attrs


class StaffUpdateSerializer(StrictSerializer):
    first_name = serializers.CharField(
        max_length=150,
        allow_blank=True,
        required=False,
    )

    last_name = serializers.CharField(
        max_length=150,
        allow_blank=True,
        required=False,
    )

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError(
                "At least one editable field is required."
            )

        return attrs


class StaffListQuerySerializer(serializers.Serializer):
    search = serializers.CharField(
        max_length=254,
        allow_blank=True,
        required=False,
        default="",
    )

    status = serializers.ChoiceField(
        choices=("all", "active", "inactive"),
        required=False,
        default="all",
    )


class StaffRoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role

        fields = (
            "id",
            "code",
            "name",
            "description",
            "is_system_role",
        )

        read_only_fields = fields
