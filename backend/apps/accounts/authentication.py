from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication


class LenientJWTAuthentication(JWTAuthentication):
    """
    Like JWTAuthentication, but an expired/invalid access token yields an
    anonymous request instead of a 401. Used where the endpoint must still
    work for a stale session (logout).
    """

    def authenticate(self, request):
        try:
            return super().authenticate(request)
        except AuthenticationFailed:
            return None
