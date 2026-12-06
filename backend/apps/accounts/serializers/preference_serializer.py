from collections.abc import Mapping

from rest_framework import serializers

from apps.accounts.models.users import User


class UserPreferenceSerializer(serializers.Serializer):
    preferred_language = serializers.ChoiceField(
        choices=User.Language.choices,
    )

    def to_internal_value(self, data):
        if isinstance(data, Mapping):
            unknown_fields = set(data) - set(self.fields)

            if unknown_fields:
                raise serializers.ValidationError(
                    {
                        field: "This field is not allowed."
                        for field in sorted(unknown_fields)
                    }
                )

        return super().to_internal_value(data)
