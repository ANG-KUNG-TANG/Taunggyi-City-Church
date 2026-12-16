from django.urls import path

from apps.accounts.views.authentication_view import (
    CSRFView,
    CookieLogoutView,
    LoginView,
    LogoutView,
    RefreshView,
)
from apps.accounts.views.preference_view import UserPreferenceView
from apps.accounts.views.profile_view import PersonalProfileView
from apps.accounts.views.profile_photo_view import PersonalPhotoView
from apps.accounts.views.password_view import PasswordChangeView
from apps.accounts.views.session_view import (
    PersonalSessionsView,
    OtherSessionsView,
    PersonalSessionView,
)


from apps.accounts.views.security_history_view import SecurityHistoryView


from apps.accounts.views.workspace_preference_view import WorkspacePreferenceView


urlpatterns = [
    path(
        "workspace-preferences/",
        WorkspacePreferenceView.as_view(),
        name="workspace-preferences",
    ),
    path("security-history/", SecurityHistoryView.as_view(), name="security-history"),
    path("profile/", PersonalProfileView.as_view(), name="personal-profile"),
    path("profile/photo/", PersonalPhotoView.as_view(), name="user-profile-photo"),
    path("password/", PasswordChangeView.as_view(), name="personal-password"),
    path("sessions/", PersonalSessionsView.as_view(), name="personal-sessions"),
    path("sessions/others/", OtherSessionsView.as_view(), name="other-sessions"),
    path(
        "sessions/<uuid:session_id>/",
        PersonalSessionView.as_view(),
        name="personal-session",
    ),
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
