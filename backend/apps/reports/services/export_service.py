"""Build CSV exports from permission-scoped report querysets."""

from apps.reports.exporters.csv_exporter import export_csv
from apps.reports.selectors.report_selectors import (
    get_attendance_report_queryset,
    get_member_report_queryset,
)


class ReportExportService:
    """Generate downloadable operational reports."""

    @staticmethod
    def export_members(*, user):
        members = get_member_report_queryset(user=user)

        rows = (
            (
                str(member.id),
                member.full_name,
                member.phone,
                member.zone.name,
                "Active" if member.is_active else "Inactive",
                member.created_at.isoformat(),
            )
            for member in members
        )

        return export_csv(
            filename="church-members.csv",
            headers=(
                "Member ID",
                "Full Name",
                "Phone",
                "Zone",
                "Status",
                "Created At",
            ),
            rows=rows,
        )

    @staticmethod
    def export_attendance(*, user, start_date=None, end_date=None):
        sessions = get_attendance_report_queryset(
            user=user,
            start_date=start_date,
            end_date=end_date,
        )

        rows = (
            (
                str(session.id),
                session.date.isoformat(),
                session.start_time.isoformat(),
                session.scope,
                session.zone.name if session.zone else "Church-wide",
                session.status,
                session.present_count,
                session.absent_count,
                session.reported_visitor_count,
            )
            for session in sessions
        )

        return export_csv(
            filename="church-attendance.csv",
            headers=(
                "Session ID",
                "Date",
                "Start Time",
                "Scope",
                "Zone",
                "Status",
                "Present",
                "Absent",
                "Visitors",
            ),
            rows=rows,
        )
