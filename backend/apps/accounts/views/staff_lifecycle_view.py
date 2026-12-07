from rest_framework.response import Response

from apps.accounts.serializers.staff_serializer import (
    StaffReadSerializer,
)

from apps.accounts.serializers.staff_lifecycle_serializer import (
    StaffRoleChangeSerializer,
    StaffRoleHistorySerializer,
    StaffStatusSerializer,
)

from apps.accounts.services.staff_lifecycle_service import (
    StaffLifecycleService,
)

from apps.accounts.views.staff_management_view import (
    AdministrationAPIView,
    StaffPagination,
)


class StaffStatusView(AdministrationAPIView):
    http_method_names = ["patch", "options"]

    def patch(self, request, account_id):
        serializer = StaffStatusSerializer(
            data=request.data,
        )

        serializer.is_valid(
            raise_exception=True,
        )

        account = StaffLifecycleService.set_active(
            actor=request.user,
            account_id=account_id,
            **serializer.validated_data,
        )

        return Response(StaffReadSerializer(account).data)


class StaffRolesView(AdministrationAPIView):
    http_method_names = [
        "get",
        "post",
        "head",
        "options",
    ]

    def get(self, request, account_id):
        queryset = StaffLifecycleService.role_history(account_id)

        paginator = StaffPagination()

        page = paginator.paginate_queryset(
            queryset,
            request,
            view=self,
        )

        serializer = StaffRoleHistorySerializer(
            page,
            many=True,
        )

        return paginator.get_paginated_response(serializer.data)

    def post(self, request, account_id):
        serializer = StaffRoleChangeSerializer(
            data=request.data,
        )

        serializer.is_valid(
            raise_exception=True,
        )

        account = StaffLifecycleService.change_role(
            actor=request.user,
            account_id=account_id,
            **serializer.validated_data,
        )

        return Response(StaffReadSerializer(account).data)
