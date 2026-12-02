"""URL routes for Attendance session and reporting endpoints."""

from django.urls import path

from apps.attendance.views.attendance_report_view import (
    AttendanceReportView,
)
from apps.attendance.views.session_view import (
    AttendanceSessionCloseView,
    AttendanceSessionDetailView,
    AttendanceSessionListCreateView,
    AttendanceSessionOpenView,
    AttendanceSessionRecordsView,
    AttendanceSessionVisitorCountView,
    AttendanceRecordCorrectionView,
)

urlpatterns = [
    path(
        "sessions/",
        AttendanceSessionListCreateView.as_view(),
        name="attendance-session-list-create",
    ),
    path(
        "sessions/<uuid:session_id>/",
        AttendanceSessionDetailView.as_view(),
        name="attendance-session-detail",
    ),
    path(
        "sessions/<uuid:session_id>/open/",
        AttendanceSessionOpenView.as_view(),
        name="attendance-session-open",
    ),
    path(
        "sessions/<uuid:session_id>/close/",
        AttendanceSessionCloseView.as_view(),
        name="attendance-session-close",
    ),
    path(
        "reports/",
        AttendanceReportView.as_view(),
        name="attendance-report",
    ),
    path(
        "sessions/<uuid:session_id>/records/",
        AttendanceSessionRecordsView.as_view(),
        name="attendance-session-records",
    ),
    path(
        "sessions/<uuid:session_id>/visitor-counts/",
        AttendanceSessionVisitorCountView.as_view(),
        name="attendance-session-visitor-counts",
    ),
    path(
        "records/<uuid:record_id>/",
        AttendanceRecordCorrectionView.as_view(),
        name="attendance-record-correction",
    ),
]
