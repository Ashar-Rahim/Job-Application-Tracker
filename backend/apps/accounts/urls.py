from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import AdminUserViewSet, LoginView, LogoutView, MeView, RefreshView, RegisterView

app_name = "accounts"

router = SimpleRouter()
router.register("users", AdminUserViewSet, basename="user")

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", RefreshView.as_view(), name="refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", MeView.as_view(), name="me"),
    *router.urls,
]
