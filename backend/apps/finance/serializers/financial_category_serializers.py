"""Serializers for financial category API responses."""

from rest_framework import serializers

from apps.finance.models import FinancialCategory


class FinancialCategoryReadSerializer(serializers.ModelSerializer):
    """Read-only representation of an active financial category."""

    class Meta:
        model = FinancialCategory
        fields = [
            "id",
            "code",
            "name",
            "scope",
            "description",
        ]
        read_only_fields = fields


class FinancialCategoryQuerySerializer(serializers.Serializer):
    """Validate optional financial category scope filtering."""

    scope = serializers.ChoiceField(
        choices=FinancialCategory.Scope.choices,
        required=False,
    )
