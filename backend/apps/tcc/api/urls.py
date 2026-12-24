from django.urls import include, path

from apps.accounts.views.staff_lifecycle_view import (
    StaffRolesView,
    StaffStatusView,
)

from apps.accounts.views.staff_management_view import (
    StaffDetailView,
    StaffListCreateView,
    StaffRoleListView,
)

from apps.tcc.api.administration_view import (
    AdministrationSummaryView,
    GeneralAuditLogView,
)
from apps.church_info.views.configuration_view import (
    ChurchInformationConfigurationView,
    SystemConfigurationView,
)

from apps.tcc.api.health_views import health_live, health_ready

urlpatterns = [
    path("v1/health/", health_live, name="health-live"),
    path("v1/health/ready/", health_ready, name="health-ready"),
    path("v1/auth/", include("apps.accounts.urls")),
    path("v1/attendance/", include("apps.attendance.urls")),
    path("v1/finance/", include("apps.finance.urls")),
    path("v1/reports/", include("apps.reports.urls")),
    path("v1/", include("apps.zones.urls")),
    path("v1/activities/", include("apps.activities.urls")),
    path("v1/members/", include("apps.members.urls")),
    path("v1/announcements/", include("apps.announcements.urls")),
    path("v1/media/", include("apps.content_media.urls")),
    path("v1/public/", include("apps.tcc.api.public_urls")),
    path(
        "v1/administration/summary/",
        AdministrationSummaryView.as_view(),
        name="administration-summary",
    ),
    path(
        "v1/administration/audit-logs/",
        GeneralAuditLogView.as_view(),
        name="administration-audit-logs",
    ),
    path(
        "v1/administration/staff/",
        StaffListCreateView.as_view(),
        name="administration-staff-list-create",
    ),
    path(
        "v1/administration/staff/<uuid:account_id>/",
        StaffDetailView.as_view(),
        name="administration-staff-detail",
    ),
    path(
        "v1/administration/roles/",
        StaffRoleListView.as_view(),
        name="administration-role-list",
    ),
    path(
        "v1/administration/staff/<uuid:account_id>/status/",
        StaffStatusView.as_view(),
        name="administration-staff-status",
    ),
    path(
        "v1/administration/staff/<uuid:account_id>/roles/",
        StaffRolesView.as_view(),
        name="administration-staff-roles",
    ),
    path(
        "v1/administration/configuration/",
        SystemConfigurationView.as_view(),
        name="administration-configuration",
    ),
    path(
        "v1/administration/configuration/church-info/",
        ChurchInformationConfigurationView.as_view(),
        name="administration-church-information",
    ),
]
