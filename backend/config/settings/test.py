"""
Test settings. Uses TEST_DATABASE_URL if set (recommended: a Postgres DB),
otherwise falls back to in-memory SQLite so the suite runs anywhere.
"""
from .base import *  # noqa: F401,F403
from .base import REST_FRAMEWORK, env

DATABASES = {"default": env.db("TEST_DATABASE_URL", default="sqlite://:memory:")}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # fast
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {k: "1000/min" for k in ("anon", "user", "auth", "refresh")}
