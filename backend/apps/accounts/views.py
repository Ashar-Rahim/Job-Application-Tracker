"""
Auth endpoints.

Refresh tokens never appear in response bodies: they are set as an HttpOnly
cookie scoped to /api/auth/ (see cookies.py). Responses carry only the
short-lived access token, which the SPA keeps in memory.
"""
from django.contrib.auth import get_user_model
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.permissions import IsAdminRole

from .authentication import LenientJWTAuthentication
from .cookies import clear_refresh_cookie, read_refresh_token, set_refresh_cookie
from .serializers import AdminUserSerializer, LoginSerializer, RegisterSerializer, UserSerializer, tokens_for

User = get_user_model()


class AuthThrottleMixin:
    """Stricter rate limit for credential endpoints (brute-force protection)."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


def _issue(response_data: dict, refresh: str, status_code=status.HTTP_200_OK) -> Response:
    response = Response(response_data, status=status_code)
    set_refresh_cookie(response, refresh)
    return response


class RegisterView(AuthThrottleMixin, generics.CreateAPIView):
    """POST /api/auth/register/ -> 201 {user, access}  + Set-Cookie: refresh_token"""

    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        tokens = tokens_for(user)
        return _issue(
            {"user": UserSerializer(user).data, "access": tokens["access"]},
            tokens["refresh"],
            status.HTTP_201_CREATED,
        )


class LoginView(AuthThrottleMixin, TokenObtainPairView):
    """POST /api/auth/login/ {email, password} -> 200 {access, user}  + Set-Cookie: refresh_token"""

    serializer_class = LoginSerializer
    # Lenient: a stale Bearer header must not block login, but DRF still needs an
    # authenticator to answer 401 (with WWW-Authenticate) rather than 403.
    authentication_classes = [LenientJWTAuthentication]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc
        data = dict(serializer.validated_data)
        refresh = data.pop("refresh")
        return _issue(data, refresh)


class RefreshView(APIView):
    """
    POST /api/auth/refresh/ -> 200 {access}  + Set-Cookie: rotated refresh_token
    Token source: HttpOnly cookie (requires X-Requested-With: XMLHttpRequest),
    or {"refresh": ...} in the body for non-browser clients.
    The presented token is blacklisted; reusing it returns 401.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = [LenientJWTAuthentication]  # see LoginView
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "refresh"

    def post(self, request):
        token = read_refresh_token(request)
        if not token:
            raise InvalidToken("No refresh token provided.")
        serializer = TokenRefreshSerializer(data={"refresh": token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc
        data = serializer.validated_data
        return _issue({"access": data["access"]}, data["refresh"])

    def handle_exception(self, exc):
        response = super().handle_exception(exc)
        # A dead refresh token in the cookie is useless — drop it so the browser stops sending it.
        if response.status_code == status.HTTP_401_UNAUTHORIZED:
            clear_refresh_cookie(response)
        return response


class LogoutView(APIView):
    """
    POST /api/auth/logout/ -> 204, refresh token blacklisted and cookie cleared.

    Works without a valid access token (the cookie identifies the session), so
    users can always sign out. When the caller IS authenticated, a body-supplied
    token must belong to them.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = [LenientJWTAuthentication]

    def post(self, request):
        raw = read_refresh_token(request)
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        if not raw:
            return response
        try:
            token = RefreshToken(raw)
        except TokenError:
            return response  # already expired/blacklisted — nothing left to revoke
        if request.user.is_authenticated and str(token.get("user_id")) != str(request.user.pk):
            return Response(
                {"refresh": ["Token does not belong to the current user."]}, status=status.HTTP_400_BAD_REQUEST
            )
        token.blacklist()
        return response


class MeView(generics.RetrieveUpdateAPIView):
    """GET / PATCH /api/auth/me/ — the current user's account & profile."""

    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class AdminUserViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet
):
    """
    /api/auth/users/        GET   admin: list accounts (?search=, ?role=, ?is_active=)
    /api/auth/users/{id}/   GET, PATCH {role, is_active}
    """

    queryset = User.objects.all().order_by("-date_joined")
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminRole]
    http_method_names = ["get", "patch", "head", "options"]
    filterset_fields = ("role", "is_active")
    search_fields = ("email", "first_name", "last_name")
    ordering_fields = ("date_joined", "last_login", "email")
