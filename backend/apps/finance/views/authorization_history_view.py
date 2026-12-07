"""Protected, target-specific financial authorization history."""

from rest_framework import serializers
from rest_framework.pagination import PageNumberPagination

from apps.audit.selectors.audit_selectors import FINANCIAL_ENTITY_TYPES
from apps.audit.views.read_only import AuditReadOnlyAPIView
from apps.finance.permissions.finance_permissions import CanManageFinance
from apps.finance.selectors.authorization_history_selector import (
    get_authorization_history,
)
from apps.finance.serializers.authorization_serializers import (
    FinancialAuthorizationReadSerializer,
)


class AuthorizationHistoryQuerySerializer(serializers.Serializer):
    entity_type = serializers.ChoiceField(choices=FINANCIAL_ENTITY_TYPES)
    entity_id = serializers.UUIDField()


class AuthorizationHistoryPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class AuthorizationHistoryView(AuditReadOnlyAPIView):
    permission_classes = [CanManageFinance]

    def get(self, request):
        serializer = AuthorizationHistoryQuerySerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        queryset = get_authorization_history(**serializer.validated_data)

        paginator = AuthorizationHistoryPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        data = FinancialAuthorizationReadSerializer(page, many=True).data
        return paginator.get_paginated_response(data)
