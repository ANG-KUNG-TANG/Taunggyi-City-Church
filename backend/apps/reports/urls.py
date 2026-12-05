"""URL routes for operational reports."""

from django.urls import path

from apps.reports.views.report_views import (
    AttendanceExportView,
    AttendanceSummaryReportView,
    MemberExportView,
    MemberSummaryReportView,
)

urlpatterns = [
    path(
        "members/summary/",
        MemberSummaryReportView.as_view(),
        name="report-member-summary",
    ),
    path(
        "members/export/",
        MemberExportView.as_view(),
        name="report-member-export",
    ),
    path(
        "attendance/summary/",
        AttendanceSummaryReportView.as_view(),
        name="report-attendance-summary",
    ),
    path(
        "attendance/export/",
        AttendanceExportView.as_view(),
        name="report-attendance-export",
    ),
]
