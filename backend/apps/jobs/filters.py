import django_filters as filters
from django.db.models import Exists, OuterRef

from .models import InterviewStage, JobApplication


class JobApplicationFilter(filters.FilterSet):
    """
    ?status=APPLIED&status=INTERVIEW       (multi-select)
    ?work_mode=REMOTE&work_mode=HYBRID     (multi-select)
    ?applied_date_after=2026-01-01&applied_date_before=2026-03-31
    ?salary_min=80000                       (posting's max >= value)
    ?has_interviews=true
    """

    status = filters.MultipleChoiceFilter(choices=JobApplication.Status.choices)
    work_mode = filters.MultipleChoiceFilter(choices=JobApplication.WorkMode.choices)
    applied_date = filters.DateFromToRangeFilter()
    updated_at = filters.DateTimeFromToRangeFilter()
    salary_min = filters.NumberFilter(field_name="salary_max", lookup_expr="gte")
    company_name = filters.CharFilter(lookup_expr="icontains")
    has_interviews = filters.BooleanFilter(method="filter_has_interviews")

    class Meta:
        model = JobApplication
        fields = ("status", "work_mode", "applied_date", "updated_at", "currency", "company_name")

    def filter_has_interviews(self, queryset, name, value):
        # Exists() instead of a join so it can't duplicate rows or skew interview_count.
        has_any = Exists(InterviewStage.objects.filter(application=OuterRef("pk")))
        return queryset.filter(has_any if value else ~has_any)


class InterviewStageFilter(filters.FilterSet):
    """?application=12  ?scheduled_at_after=...&scheduled_at_before=...  ?upcoming=true"""

    scheduled_at = filters.IsoDateTimeFromToRangeFilter()
    upcoming = filters.BooleanFilter(method="filter_upcoming")

    class Meta:
        model = InterviewStage
        fields = ("application", "scheduled_at")

    def filter_upcoming(self, queryset, name, value):
        from django.utils import timezone

        now = timezone.now()
        return queryset.filter(scheduled_at__gte=now) if value else queryset.filter(scheduled_at__lt=now)
