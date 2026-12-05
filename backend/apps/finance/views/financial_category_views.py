"""Read-only API for financial categories."""

from django.db.models import Q
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.finance.models import FinancialCategory
from apps.finance.permissions.finance_permissions import CanManageFinance
from apps.finance.serializers.financial_category_serializers import (
    FinancialCategoryQuerySerializer,
    FinancialCategoryReadSerializer,
)


class FinancialCategoryListView(APIView):
    """List active financial categories available for transactions."""

    permission_classes = [CanManageFinance]
    http_method_names = ["get", "head", "options"]

    def get(self, request):
        query_serializer = FinancialCategoryQuerySerializer(
            data=request.query_params,
        )
        query_serializer.is_valid(raise_exception=True)

        queryset = FinancialCategory.objects.filter(
            is_active=True,
        )

        scope = query_serializer.validated_data.get("scope")

        if scope:
            queryset = queryset.filter(
                Q(scope=scope) | Q(scope=FinancialCategory.Scope.BOTH),
            )

        serializer = FinancialCategoryReadSerializer(
            queryset,
            many=True,
        )

        return Response(serializer.data)
