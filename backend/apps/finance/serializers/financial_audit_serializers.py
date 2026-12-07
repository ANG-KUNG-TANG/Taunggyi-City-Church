"""Serializers for financial audit-history queries and responses."""

import re
from datetime import date
from uuid import UUID

from rest_framework import serializers

from apps.audit.models.audit_log import AuditLog
from apps.audit.selectors.audit_selectors import FINANCIAL_ENTITY_TYPES
from apps.audit.serializers.audit_query_serializers import AuditHistoryQuerySerializer


class FinancialAuditHistoryQuerySerializer(AuditHistoryQuerySerializer):
    """Validate optional financial audit-history filters."""

    entity_type = serializers.ChoiceField(
        choices=[(value, value) for value in FINANCIAL_ENTITY_TYPES],
        required=False,
    )


def _is_uuid(value):
    if not isinstance(value, str):
        return False
    try:
        return str(UUID(value)) == value.lower()
    except ValueError:
        return False


def _is_nullable_uuid(value):
    return value is None or _is_uuid(value)


def _is_date(value):
    if not isinstance(value, str):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def _is_decimal(value):
    # Preserve the string exactly; never parse through a binary float.
    # Current monetary models use at most 12 integer and 2 fractional digits.
    return isinstance(value, str) and bool(
        re.fullmatch(r"-?[0-9]{1,12}(?:\.[0-9]{1,2})?", value)
    )


def _is_currency(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[A-Z]{3}", value))


def _is_boolean(value):
    return type(value) is bool


def _is_status(value):
    return isinstance(value, str) and value in ("PENDING", "AUTHORISED", "REJECTED")


def _is_transaction_type(value):
    return isinstance(value, str) and value in ("INCOME", "EXPENSE")


def _is_adjustment_type(value):
    return isinstance(value, str) and value in ("CORRECTION", "REVERSAL")


def _is_payment_method(value):
    return isinstance(value, str) and len(value) <= 40


def _is_reason(value):
    return isinstance(value, str) and len(value) <= 500


SOURCE_FIELDS = {
    "id": _is_uuid,
    "transaction_date": _is_date,
    "amount": _is_decimal,
    "currency_code": _is_currency,
    "category_id": _is_uuid,
    "status": _is_status,
}

SNAPSHOT_FIELDS = {
    "Donation": {
        **SOURCE_FIELDS,
        "payment_method": _is_payment_method,
        "is_anonymous": _is_boolean,
    },
    "FundTransaction": {
        **SOURCE_FIELDS,
        "transaction_type": _is_transaction_type,
    },
    "FinancialAdjustment": {
        "id": _is_uuid,
        "donation_id": _is_nullable_uuid,
        "fund_transaction_id": _is_nullable_uuid,
        "adjustment_type": _is_adjustment_type,
        "amount_delta": _is_decimal,
        "reason": _is_reason,
        "status": _is_status,
    },
}


def safe_financial_snapshot(entity_type, snapshot):
    """Project approved scalar fields without changing stored audit history."""
    if not isinstance(snapshot, dict):
        return None
    fields = SNAPSHOT_FIELDS.get(entity_type, {})
    return {
        key: snapshot[key]
        for key, validator in fields.items()
        if key in snapshot and validator(snapshot[key])
    }


class FinancialAuditHistoryReadSerializer(serializers.ModelSerializer):
    """Read-only representation of a financial audit event."""

    actor_id = serializers.UUIDField(read_only=True, allow_null=True)
    actor_email = serializers.EmailField(
        source="actor.email",
        read_only=True,
        allow_null=True,
    )
    before_data = serializers.SerializerMethodField()
    after_data = serializers.SerializerMethodField()

    def get_before_data(self, obj):
        return safe_financial_snapshot(obj.entity_type, obj.before_data)

    def get_after_data(self, obj):
        return safe_financial_snapshot(obj.entity_type, obj.after_data)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor_id",
            "actor_email",
            "entity_type",
            "entity_id",
            "action",
            "before_data",
            "after_data",
            "occurred_at",
            "correlation_id",
        ]
        read_only_fields = fields
