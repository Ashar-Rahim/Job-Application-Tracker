from rest_framework.routers import DefaultRouter

from .views import ResumeViewSet

app_name = "resumes"

router = DefaultRouter()
# Mounted at /api/resumes/, so the viewset sits at the root: /api/resumes/<id>/...
router.register("", ResumeViewSet, basename="resume")

urlpatterns = router.urls
