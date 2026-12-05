"""Aggregation services for operational reports."""

from django.db.models import Count

from apps.reports.selectors.report_selectors import (
    get_attendance_report_queryset,
    get_member_report_queryset,
)


class ReportService:
    """Build operational report summaries from authorised querysets."""

    @staticmethod
    def get_member_summary(*, user):
        members = get_member_report_queryset(user=user)

        totals = members.aggregate(
            total=Count("id"),
            active=Count("id", filter=models_q_active()),
            inactive=Count("id", filter=models_q_inactive()),
        )

        by_zone = list(
            members.values("zone__id", "zone__name")
            .annotate(
                total=Count("id"),
                active=Count("id", filter=models_q_active()),
                inactive=Count("id", filter=models_q_inactive()),
            )
            .order_by("zone__name")
        )

        return {
            **totals,
            "by_zone": [
                {
                    "zone_id": str(item["zone__id"]),
                    "zone": item["zone__name"],
                    "total": item["total"],
                    "active": item["active"],
                    "inactive": item["inactive"],
                }
                for item in by_zone
            ],
        }

    @staticmethod
    def get_attendance_summary(*, user, start_date=None, end_date=None):
        sessions = get_attendance_report_queryset(
            user=user,
            start_date=start_date,
            end_date=end_date,
        )

        session_count = 0
        present_count = 0
        absent_count = 0
        visitor_count = 0

        for session in sessions:
            session_count += 1
            present_count += session.present_count
            absent_count += session.absent_count
            visitor_count += session.reported_visitor_count

        recorded_members = present_count + absent_count
        attendance_rate = (
            round((present_count / recorded_members) * 100, 2)
            if recorded_members
            else 0
        )

        return {
            "session_count": session_count,
            "present_count": present_count,
            "absent_count": absent_count,
            "visitor_count": visitor_count,
            "recorded_members": recorded_members,
            "attendance_rate": attendance_rate,
        }


# Keep the filter expressions centralised and explicit.
def models_q_active():
    from django.db.models import Q

    return Q(is_active=True)


def models_q_inactive():
    from django.db.models import Q

    return Q(is_active=False)
