"""Database selectors for audit history."""

from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.audit.models.audit_log import AuditLog


FINANCIAL_ENTITY_TYPES = (
    "Donation",
    "FundTransaction",
    "FinancialAdjustment",
)

GENERAL_AUDIT_FIELDS = (
    "id",
    "actor_id",
    "entity_type",
    "entity_id",
    "action",
    "occurred_at",
    "correlation_id",
)


def _apply_filters(queryset, filters=None):
    filters = filters or {}
    for field in (
        "entity_type",
        "entity_id",
        "actor_id",
        "action",
        "correlation_id",
    ):
        if filters.get(field) is not None:
            queryset = queryset.filter(**{field: filters[field]})

    if filters.get("start_date") or filters.get("end_date"):
        # Use the configured system timezone, not a request's active timezone.
        queryset = queryset.alias(
            audit_date=TruncDate("occurred_at", tzinfo=timezone.get_default_timezone())
        )
        if filters.get("start_date"):
            queryset = queryset.filter(audit_date__gte=filters["start_date"])
        if filters.get("end_date"):
            queryset = queryset.filter(audit_date__lte=filters["end_date"])

    return queryset.order_by("-occurred_at", "-id")


def get_general_audit_history(filters=None):
    """Select metadata only, without loading private snapshots."""
    return _apply_filters(AuditLog.objects.all(), filters).values(*GENERAL_AUDIT_FIELDS)


def get_financial_audit_history(filters=None):
    """Return audit events belonging exclusively to financial entities."""
    queryset = AuditLog.objects.filter(
        entity_type__in=FINANCIAL_ENTITY_TYPES,
    ).select_related("actor")
    return _apply_filters(queryset, filters)
