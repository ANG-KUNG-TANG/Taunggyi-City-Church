"""Serializers and validation for operational reports."""

from rest_framework import serializers


class ReportDateRangeSerializer(serializers.Serializer):
    """Validate optional report date filters."""

    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False)

    def validate(self, attrs):
        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")

        if start_date and end_date and start_date > end_date:
            raise serializers.ValidationError(
                {"end_date": "End date must not precede start date."}
            )

        return attrs
