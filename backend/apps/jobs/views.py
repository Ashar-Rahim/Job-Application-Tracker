from django.db.models import Count
from rest_framework import viewsets

from apps.core.mixins import OwnerScopedQuerysetMixin
from apps.core.permissions import IsOwnerOrAdmin

from .filters import InterviewStageFilter, JobApplicationFilter
from .models import InterviewStage, JobApplication
from .serializers import InterviewStageSerializer, JobApplicationSerializer


class JobApplicationViewSet(OwnerScopedQuerysetMixin, viewsets.ModelViewSet):
    """
    /api/jobs/applications/        GET (list), POST
    /api/jobs/applications/{id}/   GET, PUT, PATCH, DELETE
    """

    queryset = JobApplication.objects.annotate(interview_count=Count("interviews")).prefetch_related("interviews")
    serializer_class = JobApplicationSerializer
    permission_classes = [IsOwnerOrAdmin]
    owner_field = "user"
    filterset_class = JobApplicationFilter
    search_fields = ("company_name", "role_title", "location", "notes")
    ordering_fields = ("updated_at", "created_at", "applied_date", "company_name", "role_title", "status", "salary_max")
    ordering = ("-updated_at",)


class InterviewStageViewSet(OwnerScopedQuerysetMixin, viewsets.ModelViewSet):
    """
    /api/jobs/interviews/          GET (list, ?application=<id>), POST
    /api/jobs/interviews/{id}/     GET, PUT, PATCH, DELETE
    """

    queryset = InterviewStage.objects.select_related("application")
    serializer_class = InterviewStageSerializer
    permission_classes = [IsOwnerOrAdmin]
    owner_field = "application.user"
    filterset_class = InterviewStageFilter
    search_fields = ("stage_name", "interviewer", "feedback", "application__company_name")
    ordering_fields = ("scheduled_at", "created_at", "stage_name")
