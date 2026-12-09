from django.urls import path

from apps.accounts.views.authentication_view import (
    CSRFView,
    CookieLogoutView,
    LoginView,
    LogoutView,
    RefreshView,
)
from apps.accounts.views.preference_view import UserPreferenceView


urlpatterns = [
    path("csrf/", CSRFView.as_view(), name="csrf"),
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", RefreshView.as_view(), name="refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("logout/cookie/", CookieLogoutView.as_view(), name="cookie-logout"),
    path(
        "preferences/",
        UserPreferenceView.as_view(),
        name="user-preferences",
    ),
]
