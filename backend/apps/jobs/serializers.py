import re

from django.utils import timezone
from rest_framework import serializers

from apps.core.permissions import is_admin

from .models import InterviewStage, JobApplication


class InterviewStageSerializer(serializers.ModelSerializer):
    class Meta:
        model = InterviewStage
        fields = ("id", "application", "stage_name", "scheduled_at", "interviewer", "feedback", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")

    def get_fields(self):
        fields = super().get_fields()
        # Tenant isolation: users can only attach interviews to their own applications.
        # A foreign id fails validation as "does not exist" (no existence leak).
        request = self.context.get("request")
        if request is not None and not is_admin(request.user):
            fields["application"].queryset = JobApplication.objects.filter(user=request.user)
        return fields


class NestedInterviewStageSerializer(serializers.ModelSerializer):
    class Meta:
        model = InterviewStage
        fields = ("id", "stage_name", "scheduled_at", "interviewer", "feedback")


class JobApplicationSerializer(serializers.ModelSerializer):
    interviews = NestedInterviewStageSerializer(many=True, read_only=True)
    interview_count = serializers.SerializerMethodField()
    # Declared explicitly so lowercase input is normalised before the ISO check.
    currency = serializers.CharField(max_length=3, required=False, default="USD")

    class Meta:
        model = JobApplication
        fields = (
            "id",
            "company_name",
            "role_title",
            "job_url",
            "location",
            "work_mode",
            "status",
            "salary_min",
            "salary_max",
            "currency",
            "applied_date",
            "notes",
            "interview_count",
            "interviews",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def get_interview_count(self, obj) -> int:
        # Annotated on list/retrieve; freshly created/updated instances lack it.
        count = getattr(obj, "interview_count", None)
        return count if count is not None else obj.interviews.count()

    def validate_currency(self, value):
        value = value.upper()
        if not re.fullmatch(r"[A-Z]{3}", value):
            raise serializers.ValidationError("Use a 3-letter ISO 4217 code, e.g. USD.")
        return value

    def validate(self, attrs):
        # Merge with the instance so PATCH validates against the full resulting row.
        current = lambda f: attrs.get(f, getattr(self.instance, f, None))  # noqa: E731

        lo, hi = current("salary_min"), current("salary_max")
        if lo is not None and hi is not None and lo > hi:
            raise serializers.ValidationError({"salary_max": "Must be greater than or equal to salary_min."})

        applied = current("applied_date")
        if applied and applied > timezone.localdate():
            raise serializers.ValidationError({"applied_date": "Cannot be in the future."})

        # Moving past SAVED without a date: assume it was applied today.
        if current("status") != JobApplication.Status.SAVED and not applied:
            attrs["applied_date"] = timezone.localdate()
        return attrs
