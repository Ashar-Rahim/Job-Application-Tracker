"""
Root URL configuration.

All API routes are served under /api/. Each domain app owns its own
urls.py and is mounted here, keeping API contracts separated by domain.
"""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health(_request):
    return JsonResponse({"status": "ok"})


api_patterns = [
    path("auth/", include("apps.accounts.urls")),
    path("jobs/", include("apps.jobs.urls")),
    path("resumes/", include("apps.resumes.urls")),
    path("analytics/", include("apps.analytics.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", health, name="health"),
    path("api/", include(api_patterns)),
]
