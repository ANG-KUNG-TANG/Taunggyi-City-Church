from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models.role import Role
from apps.accounts.permissions.role_permission import IsAdministrator

from apps.accounts.serializers.staff_serializer import (
    STAFF_ROLE_CODES,
    StaffCreateSerializer,
    StaffListQuerySerializer,
    StaffReadSerializer,
    StaffRoleSerializer,
    StaffUpdateSerializer,
)

from apps.accounts.services.staff_management_service import (
    StaffManagementService,
)


class StaffPagination(PageNumberPagination):
    page_size = 20


class AdministrationAPIView(APIView):
    """Common authorization and cache policy for staff management."""

    permission_classes = [IsAdministrator]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(
            request,
            response,
            *args,
            **kwargs,
        )

        response["Cache-Control"] = "no-store"

        return response


class StaffListCreateView(AdministrationAPIView):
    http_method_names = ["get", "post", "head", "options"]

    def get(self, request):
        serializer = StaffListQuerySerializer(
            data=request.query_params,
        )

        serializer.is_valid(raise_exception=True)

        queryset = StaffManagementService.list_accounts(
            **serializer.validated_data,
        )

        paginator = StaffPagination()

        page = paginator.paginate_queryset(
            queryset,
            request,
            view=self,
        )

        response_serializer = StaffReadSerializer(
            page,
            many=True,
        )

        return paginator.get_paginated_response(response_serializer.data)

    def post(self, request):
        serializer = StaffCreateSerializer(
            data=request.data,
        )

        serializer.is_valid(raise_exception=True)

        account = StaffManagementService.create_account(
            actor=request.user,
            **serializer.validated_data,
        )

        return Response(
            StaffReadSerializer(account).data,
            status=status.HTTP_201_CREATED,
        )


class StaffDetailView(AdministrationAPIView):
    http_method_names = ["get", "patch", "head", "options"]

    def get(self, request, account_id):
        account = StaffManagementService.get_account(account_id)

        return Response(StaffReadSerializer(account).data)

    def patch(self, request, account_id):
        serializer = StaffUpdateSerializer(
            data=request.data,
        )

        serializer.is_valid(raise_exception=True)

        account = StaffManagementService.update_account(
            actor=request.user,
            account_id=account_id,
            changes=serializer.validated_data,
        )

        return Response(StaffReadSerializer(account).data)


class StaffRoleListView(AdministrationAPIView):
    http_method_names = ["get", "head", "options"]

    def get(self, request):
        roles = Role.objects.filter(
            code__in=STAFF_ROLE_CODES,
        ).order_by("code")

        return Response(
            StaffRoleSerializer(
                roles,
                many=True,
            ).data
        )
