from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.utils import timezone

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models.role import Role
from apps.accounts.permissions.role_permission import IsAdministrator
from apps.audit.models.audit_log import AuditLog


class AdministrationSummaryView(APIView):
    """Read-only administrator system summary."""

    permission_classes = [IsAdministrator]
    http_method_names = ["get", "head", "options"]

    def get(self, request):
        User = get_user_model()

        staff = User.objects.aggregate(
            total=Count("id"),
            active=Count("id", filter=Q(is_active=True)),
            inactive=Count("id", filter=Q(is_active=False)),
        )

        roles = list(
            Role.objects.order_by("code").values_list(
                "code",
                flat=True,
            )
        )

        return Response(
            {
                "staff": staff,
                "roles": roles,
                "audit_events": AuditLog.objects.count(),
                "system": {
                    "application": "Taunggyi City Church",
                    "api_version": "v1",
                    "timezone": settings.TIME_ZONE,
                    "server_time": timezone.now().isoformat(),
                    "database_engine": settings.DATABASES["default"]["ENGINE"].rsplit(
                        ".", 1
                    )[-1],
                },
            },
            headers={"Cache-Control": "no-store"},
        )


class GeneralAuditPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class GeneralAuditLogView(APIView):
    """Read-only general audit metadata for Administrators."""

    permission_classes = [IsAdministrator]
    http_method_names = ["get", "head", "options"]

    def get(self, request):
        queryset = AuditLog.objects.order_by(
            "-occurred_at",
            "-id",
        ).values(
            "id",
            "actor_id",
            "entity_type",
            "entity_id",
            "action",
            "occurred_at",
        )

        paginator = GeneralAuditPagination()

        page = paginator.paginate_queryset(
            queryset,
            request,
            view=self,
        )

        response = paginator.get_paginated_response(page)
        response["Cache-Control"] = "no-store"

        return response
