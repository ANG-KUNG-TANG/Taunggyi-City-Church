from django.urls import path

from apps.announcements.views.announcement_views import (
    PublicAnnouncementDetailView,
    PublicAnnouncementListView,
)

urlpatterns = [
    path(
        "announcements/",
        PublicAnnouncementListView.as_view(),
        name="public-announcements",
    ),
    path(
        "announcements/<uuid:announcement_id>/",
        PublicAnnouncementDetailView.as_view(),
        name="public-announcement-detail",
    ),
]
