"""Permissions for operational reports."""

from rest_framework.permissions import BasePermission

from apps.zones.permissions.zone_permissions import has_active_role


class CanAccessOperationalReports(BasePermission):
    """Allow active Pastors and Zone Leaders to access operational reports."""

    message = "Only Pastors and Zone Leaders may access operational reports."

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated or not user.is_active:
            return False

        is_pastor = has_active_role(user, "PASTOR")
        is_zone_leader = has_active_role(user, "ZONE_LEADER")

        return is_pastor or is_zone_leader
