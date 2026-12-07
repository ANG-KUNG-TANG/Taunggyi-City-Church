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
from apps.audit.selectors.audit_selectors import get_general_audit_history
from apps.audit.serializers.audit_query_serializers import AuditHistoryQuerySerializer
from apps.audit.views.read_only import AuditReadOnlyAPIView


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


class GeneralAuditLogView(AuditReadOnlyAPIView):
    """Read-only general audit metadata for Administrators."""

    permission_classes = [IsAdministrator]

    def get(self, request):
        # Preserve explicitly empty query values for validation.
        serializer = AuditHistoryQuerySerializer(
            data=request.query_params.dict(),
        )
        serializer.is_valid(raise_exception=True)
        queryset = get_general_audit_history(serializer.validated_data)

        paginator = GeneralAuditPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(page)
