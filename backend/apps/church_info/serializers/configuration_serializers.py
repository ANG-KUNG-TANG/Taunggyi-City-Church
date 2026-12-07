"""Strict serializers for administrator-managed church configuration."""

from urllib.parse import urlsplit

from rest_framework import serializers

from apps.accounts.serializers.staff_serializer import StrictSerializer

from apps.church_info.models.church_information import ChurchInformation


CHURCH_INFORMATION_FIELDS = (
    "church_name",
    "description",
    "address",
    "phone",
    "email",
    "website",
    "service_times",
    "social_links",
    "is_published",
)


class StringInputMixin:
    """Reject numeric and other non-string JSON values."""

    def to_internal_value(self, data):
        if not isinstance(data, str):
            raise serializers.ValidationError("A text value is required.")

        return super().to_internal_value(data)


class StrictTextField(
    StringInputMixin,
    serializers.CharField,
):
    pass


class StrictEmailField(
    StringInputMixin,
    serializers.EmailField,
):
    pass


class StrictHTTPURLField(
    StringInputMixin,
    serializers.URLField,
):
    """Allow public HTTP and HTTPS URLs without embedded credentials."""

    def to_internal_value(self, data):
        value = super().to_internal_value(data)

        try:
            parsed = urlsplit(value)

            if (
                parsed.scheme.lower() not in ("http", "https")
                or not parsed.hostname
                or parsed.username is not None
                or parsed.password is not None
            ):
                raise ValueError

        except ValueError:
            raise serializers.ValidationError(
                "Enter a valid HTTP or HTTPS URL without credentials."
            ) from None

        return value


class StrictBooleanField(serializers.BooleanField):
    """Require an actual JSON boolean."""

    def to_internal_value(self, data):
        if not isinstance(data, bool):
            raise serializers.ValidationError("A boolean value is required.")

        return data


class ChurchServiceTimeSerializer(StrictSerializer):
    """Validate one public worship schedule."""

    day = StrictTextField(
        max_length=60,
    )

    time = StrictTextField(
        max_length=120,
    )


class ChurchSocialLinkSerializer(StrictSerializer):
    """Validate one public social media link."""

    platform = StrictTextField(
        max_length=80,
    )

    url = StrictHTTPURLField(
        max_length=2048,
    )


class ChurchInformationFieldsSerializer(StrictSerializer):
    """Explicit allowlist of editable church information fields."""

    church_name = StrictTextField(
        max_length=200,
    )

    description = StrictTextField(
        max_length=10000,
        allow_blank=True,
    )

    address = StrictTextField(
        max_length=2000,
        allow_blank=True,
    )

    phone = StrictTextField(
        max_length=30,
        allow_blank=True,
    )

    email = StrictEmailField(
        max_length=254,
        allow_blank=True,
    )

    website = StrictHTTPURLField(
        max_length=200,
        allow_blank=True,
    )

    service_times = ChurchServiceTimeSerializer(
        many=True,
        allow_empty=True,
        max_length=30,
    )

    social_links = ChurchSocialLinkSerializer(
        many=True,
        allow_empty=True,
        max_length=30,
    )

    is_published = StrictBooleanField()


class ChurchInformationWriteSerializer(ChurchInformationFieldsSerializer):
    """Validate a complete PUT or partial PATCH request."""

    expected_updated_at = serializers.DateTimeField(
        allow_null=True,
        required=True,
        write_only=True,
    )

    def get_fields(self):
        fields = super().get_fields()

        # Only top-level configuration fields become optional.
        # Nested schedule and social-link objects remain complete.
        if self.context.get("patch", False):
            for field_name in CHURCH_INFORMATION_FIELDS:
                fields[field_name].required = False

        return fields

    def validate(self, attrs):
        if not any(field_name in attrs for field_name in CHURCH_INFORMATION_FIELDS):
            raise serializers.ValidationError(
                "At least one configuration field is required."
            )

        return attrs


class ChurchInformationConfigurationSerializer(serializers.ModelSerializer):
    """Administrator representation including publication state."""

    updated_at = serializers.DateTimeField(
        read_only=True,
        format="iso-8601",
    )

    class Meta:
        model = ChurchInformation

        fields = (
            *CHURCH_INFORMATION_FIELDS,
            "updated_at",
        )

        read_only_fields = fields
