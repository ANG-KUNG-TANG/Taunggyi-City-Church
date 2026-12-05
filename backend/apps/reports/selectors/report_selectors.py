"""Permission-scoped selectors used by operational reports."""

from apps.attendance.selectors.attendance_selector import AttendanceSelector
from apps.members.selectors.member_selector import get_members_for_user


def get_member_report_queryset(*, user):
    """Return members visible to the requesting user."""

    return (
        get_members_for_user(user)
        .select_related("zone")
        .order_by(
            "zone__name",
            "full_name",
        )
    )


def get_attendance_report_queryset(*, user, start_date=None, end_date=None):
    """Return attendance sessions visible to the requesting user."""

    return AttendanceSelector.get_session_report(
        user=user,
        start_date=start_date,
        end_date=end_date,
    )
