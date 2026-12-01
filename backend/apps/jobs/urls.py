from rest_framework.routers import DefaultRouter

from .views import InterviewStageViewSet, JobApplicationViewSet

app_name = "jobs"

router = DefaultRouter()
router.register("applications", JobApplicationViewSet, basename="application")
router.register("interviews", InterviewStageViewSet, basename="interview")

urlpatterns = router.urls
