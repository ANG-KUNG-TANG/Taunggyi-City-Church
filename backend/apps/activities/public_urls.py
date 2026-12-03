from django.urls import path

from apps.activities.views.activities_view import (
    PublicActivityDetailView,
    PublicActivityListView,
)

urlpatterns = [
    path(
        "activities/",
        PublicActivityListView.as_view(),
        name="public-activities",
    ),
    path(
        "activities/<uuid:activity_id>/",
        PublicActivityDetailView.as_view(),
        name="public-activity-detail",
    ),
]
