"""Shared filters for audit review; no domain write operations."""

from rest_framework import serializers

from apps.audit.models.audit_log import AuditLog


class AuditHistoryQuerySerializer(serializers.Serializer):
    entity_type = serializers.CharField(
        required=False, max_length=80, trim_whitespace=False
    )
    entity_id = serializers.UUIDField(required=False)
    actor_id = serializers.UUIDField(required=False)
    action = serializers.ChoiceField(choices=AuditLog.Action.choices, required=False)
    correlation_id = serializers.UUIDField(required=False)
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False)

    def validate_entity_type(self, value):
        if not value.strip():
            raise serializers.ValidationError("Entity type must not be blank.")
        return value

    def validate(self, attrs):
        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")
        if start_date and end_date and start_date > end_date:
            raise serializers.ValidationError(
                "start_date must not be later than end_date."
            )
        return attrs
