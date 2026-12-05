"""Protected operational reporting API views."""

from rest_framework.response import Response
from rest_framework.views import APIView

from apps.reports.permissions.report_permissions import (
    CanAccessOperationalReports,
)
from apps.reports.serializers.report_serializers import (
    ReportDateRangeSerializer,
)
from apps.reports.services.export_service import ReportExportService
from apps.reports.services.report_service import ReportService


class MemberSummaryReportView(APIView):
    """Return member totals within the user's authorised zone scope."""

    permission_classes = [CanAccessOperationalReports]

    def get(self, request):
        summary = ReportService.get_member_summary(user=request.user)
        return Response(summary)


class AttendanceSummaryReportView(APIView):
    """Return attendance totals within the user's authorised scope."""

    permission_classes = [CanAccessOperationalReports]

    def get(self, request):
        query_serializer = ReportDateRangeSerializer(
            data=request.query_params,
        )
        query_serializer.is_valid(raise_exception=True)

        filters = query_serializer.validated_data

        summary = ReportService.get_attendance_summary(
            user=request.user,
            start_date=filters.get("start_date"),
            end_date=filters.get("end_date"),
        )

        return Response(
            {
                "start_date": filters.get("start_date"),
                "end_date": filters.get("end_date"),
                **summary,
            }
        )


class MemberExportView(APIView):
    """Export members visible to the requesting user."""

    permission_classes = [CanAccessOperationalReports]

    def get(self, request):
        return ReportExportService.export_members(user=request.user)


class AttendanceExportView(APIView):
    """Export attendance sessions visible to the requesting user."""

    permission_classes = [CanAccessOperationalReports]

    def get(self, request):
        query_serializer = ReportDateRangeSerializer(
            data=request.query_params,
        )
        query_serializer.is_valid(raise_exception=True)

        filters = query_serializer.validated_data

        return ReportExportService.export_attendance(
            user=request.user,
            start_date=filters.get("start_date"),
            end_date=filters.get("end_date"),
        )
