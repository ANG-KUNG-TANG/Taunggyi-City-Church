from django.urls import include, path

from apps.tcc.api.administration_view import (
    AdministrationSummaryView,
    GeneralAuditLogView,
)


urlpatterns = [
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
]
