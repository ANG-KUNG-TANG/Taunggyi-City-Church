"""
URL configuration for the Announcement API.
"""

from django.urls import path

from apps.announcements.views.announcement_views import (
    AnnouncementArchiveView,
    AnnouncementCreateView,
    AnnouncementManagementDetailView,
    AnnouncementManagementListView,
    AnnouncementPublishView,
    PublicAnnouncementDetailView,
)
from apps.content_media.views.media_views import (
    AnnouncementMediaListUploadView,
)

urlpatterns = [
    # Public announcement collection and legacy detail endpoint
    path(
        "",
        AnnouncementCreateView.as_view(),
        name="announcement-collection",
    ),
    path(
        "public/<uuid:announcement_id>/",
        PublicAnnouncementDetailView.as_view(),
        name="announcement-legacy-public-detail",
    ),
    # Canonical announcement publishing endpoint
    path(
        "<uuid:announcement_id>/publish/",
        AnnouncementPublishView.as_view(),
        name="announcement-publish-canonical",
    ),
    # Announcement management endpoints
    path(
        "manage/",
        AnnouncementManagementListView.as_view(),
        name="announcement-management-list",
    ),
    path(
        "manage/create/",
        AnnouncementCreateView.as_view(),
        name="announcement-create",
    ),
    path(
        "manage/<uuid:announcement_id>/",
        AnnouncementManagementDetailView.as_view(),
        name="announcement-management-detail",
    ),
    path(
        "manage/<uuid:announcement_id>/publish/",
        AnnouncementPublishView.as_view(),
        name="announcement-publish",
    ),
    path(
        "manage/<uuid:announcement_id>/archive/",
        AnnouncementArchiveView.as_view(),
        name="announcement-archive",
    ),
    path(
        "manage/<uuid:announcement_id>/media/",
        AnnouncementMediaListUploadView.as_view(),
        name="announcement-media-list-upload",
    ),
]
