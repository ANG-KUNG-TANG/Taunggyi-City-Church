from django.urls import include, path

urlpatterns = [
    path("", include("apps.activities.public_urls")),
    path("", include("apps.announcements.public_urls")),
    path("", include("apps.church_info.urls")),
]
