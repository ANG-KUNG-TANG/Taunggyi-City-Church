from django.urls import path

from apps.accounts.views.authentication_view import (
    CSRFView,
    LoginView,
    LogoutView,
    RefreshView,
)


urlpatterns = [
    path("csrf/", CSRFView.as_view(), name="csrf"),
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", RefreshView.as_view(), name="refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
]
