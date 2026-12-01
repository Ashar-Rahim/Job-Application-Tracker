"""Helpers for the HttpOnly refresh-token cookie (see settings.REFRESH_COOKIE)."""
from django.conf import settings
from rest_framework.exceptions import PermissionDenied


def _cfg():
    return settings.REFRESH_COOKIE


def set_refresh_cookie(response, refresh_token: str) -> None:
    cfg = _cfg()
    response.set_cookie(
        cfg["name"],
        refresh_token,
        max_age=cfg["max_age"],
        path=cfg["path"],
        domain=cfg["domain"],
        secure=cfg["secure"],
        httponly=True,
        samesite=cfg["samesite"],
    )


def clear_refresh_cookie(response) -> None:
    cfg = _cfg()
    response.delete_cookie(cfg["name"], path=cfg["path"], domain=cfg["domain"], samesite=cfg["samesite"])


def read_refresh_token(request) -> str | None:
    """
    Cookie first (browsers), then request body (non-browser clients, e.g. mobile/CLI).
    A cookie-sourced token is only honoured with the anti-CSRF header present.
    """
    cfg = _cfg()
    cookie_token = request.COOKIES.get(cfg["name"])
    if cookie_token:
        if request.META.get(cfg["csrf_header"]) != "XMLHttpRequest":
            raise PermissionDenied("Missing X-Requested-With header.")
        return cookie_token
    body_token = request.data.get("refresh") if hasattr(request.data, "get") else None
    return body_token or None
