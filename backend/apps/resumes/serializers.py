"""
API contracts for resumes.

JSON section fields are validated item-by-item with the *Item serializers
below, so what's stored in Resume.experience etc. always has a known shape
(the scorer and PDF templates rely on it).

Dates are strings: "YYYY", "YYYY-MM" or "YYYY-MM-DD".
"""
import re

from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Resume, ResumeReview
from .services.resume_scorer import CATEGORY_WEIGHTS, weighted_overall

User = get_user_model()

DATE_PATTERN = re.compile(r"^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$")
MAX_ITEMS = 30
MAX_BULLETS = 12


def _date_field():
    return serializers.RegexField(
        DATE_PATTERN, required=False, allow_blank=True,
        error_messages={"invalid": "Use YYYY, YYYY-MM or YYYY-MM-DD."},
    )


def _bullets_field():
    return serializers.ListField(
        child=serializers.CharField(max_length=400, trim_whitespace=True),
        required=False, max_length=MAX_BULLETS, default=list,
    )


def _http_url(**kw):
    # URLField already restricts schemes to http/https/ftp(s); disallow ftp too.
    return serializers.URLField(max_length=500, validators=[_only_http], **kw)


def _only_http(value):
    if value and not value.lower().startswith(("http://", "https://")):
        raise serializers.ValidationError("Only http(s) links are allowed.")


class DatedItemMixin:
    def validate(self, attrs):
        if attrs.get("current"):
            attrs["end_date"] = ""
        start, end = attrs.get("start_date") or "", attrs.get("end_date") or ""
        # Lexicographic comparison works for ISO prefixes of equal granularity; compare on the shared prefix.
        n = min(len(start), len(end))
        if start and end and end[:n] < start[:n]:
            raise serializers.ValidationError({"end_date": "Must be on or after start_date."})
        return attrs


class LinkItem(serializers.Serializer):
    label = serializers.CharField(max_length=40, required=False, allow_blank=True)
    url = _http_url()


class ExperienceItem(DatedItemMixin, serializers.Serializer):
    title = serializers.CharField(max_length=150)
    company = serializers.CharField(max_length=150)
    location = serializers.CharField(max_length=120, required=False, allow_blank=True)
    start_date = _date_field()
    end_date = _date_field()
    current = serializers.BooleanField(required=False, default=False)
    bullets = _bullets_field()


class EducationItem(DatedItemMixin, serializers.Serializer):
    institution = serializers.CharField(max_length=150)
    degree = serializers.CharField(max_length=150, required=False, allow_blank=True)
    field = serializers.CharField(max_length=150, required=False, allow_blank=True)
    start_date = _date_field()
    end_date = _date_field()
    current = serializers.BooleanField(required=False, default=False)
    grade = serializers.CharField(max_length=40, required=False, allow_blank=True)
    details = serializers.CharField(max_length=500, required=False, allow_blank=True)


class ProjectItem(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    url = _http_url(required=False, allow_blank=True)
    description = serializers.CharField(max_length=500, required=False, allow_blank=True)
    bullets = _bullets_field()
    technologies = serializers.ListField(
        child=serializers.CharField(max_length=60), required=False, max_length=20, default=list
    )


class CertificationItem(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    issuer = serializers.CharField(max_length=150, required=False, allow_blank=True)
    date = _date_field()
    url = _http_url(required=False, allow_blank=True)


class StructuredList(serializers.ListField):
    """
    A JSON list whose items must each satisfy `item_class`.

    Items are validated by a standalone (unbound) serializer on purpose: when the
    parent runs with partial=True (PATCH), DRF would otherwise relax *required*
    fields inside every nested item too, letting e.g. an experience entry without
    a company through. A section is always replaced whole, so its items are
    always validated whole.
    """

    def __init__(self, item_class, **kwargs):
        self.item_class = item_class
        super().__init__(child=item_class(), **kwargs)

    def run_child_validation(self, data):
        result, errors = [], {}
        for idx, item in enumerate(data):
            item_serializer = self.item_class(data=item)
            if item_serializer.is_valid():
                result.append(dict(item_serializer.validated_data))
            else:
                errors[idx] = item_serializer.errors
        if errors:
            raise serializers.ValidationError(errors)
        return result


def _section(item_serializer):
    # A ListField (not many=True) so ModelSerializer treats it as a plain JSON value.
    return StructuredList(item_serializer, required=False, max_length=MAX_ITEMS)


class OwnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name")


class ResumeSerializer(serializers.ModelSerializer):
    owner = OwnerSerializer(source="user", read_only=True)
    links = _section(LinkItem)
    skills = serializers.ListField(
        # allow_blank so validate_skills can silently drop empty entries from the editor.
        child=serializers.CharField(max_length=60, allow_blank=True), required=False, max_length=60
    )
    experience = _section(ExperienceItem)
    education = _section(EducationItem)
    projects = _section(ProjectItem)
    certifications = _section(CertificationItem)
    assigned_reviewers = serializers.PrimaryKeyRelatedField(
        many=True, required=False, queryset=User.objects.filter(role=User.Role.REVIEWER, is_active=True)
    )
    score_is_stale = serializers.BooleanField(read_only=True)

    class Meta:
        model = Resume
        fields = (
            "id", "owner", "title", "template_key", "target_role",
            "full_name", "headline", "email", "phone", "location", "links",
            "summary", "skills", "experience", "education", "projects", "certifications",
            "overall_score", "rating_breakdown", "scored_at", "score_is_stale",
            "is_shared_for_review", "assigned_reviewers",
            "created_at", "updated_at",
        )
        read_only_fields = ("id", "overall_score", "rating_breakdown", "scored_at", "created_at", "updated_at")

    def validate_skills(self, value):
        # Trim, drop blanks, de-duplicate case-insensitively, keep order.
        seen, out = set(), []
        for s in (v.strip() for v in value):
            if s and s.lower() not in seen:
                seen.add(s.lower())
                out.append(s)
        return out

    def validate_assigned_reviewers(self, value):
        request = self.context.get("request")
        if request and any(u.pk == request.user.pk for u in value):
            raise serializers.ValidationError("You cannot assign yourself as a reviewer of your own resume.")
        return value


class ResumeListSerializer(serializers.ModelSerializer):
    """Lightweight row for list views."""

    owner = OwnerSerializer(source="user", read_only=True)
    score_is_stale = serializers.BooleanField(read_only=True)

    class Meta:
        model = Resume
        fields = (
            "id", "owner", "title", "template_key", "target_role", "overall_score",
            "score_is_stale", "is_shared_for_review", "updated_at",
        )


class CategoryScoresField(serializers.DictField):
    child = serializers.IntegerField(min_value=0, max_value=100)

    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        expected = set(CATEGORY_WEIGHTS)
        if set(value) != expected:
            raise serializers.ValidationError(f"Provide exactly these keys: {', '.join(sorted(expected))}.")
        return value


class ResumeReviewSerializer(serializers.ModelSerializer):
    """
    Reviewer rubric rating. Send `category_scores` (all three categories, 0–100);
    `score` defaults to their weighted mean but can be overridden.
    """

    reviewer = OwnerSerializer(read_only=True)
    category_scores = CategoryScoresField()
    score = serializers.IntegerField(min_value=0, max_value=100, required=False)

    class Meta:
        model = ResumeReview
        fields = (
            "id", "resume", "reviewer", "is_automated", "score", "category_scores",
            "strengths", "improvements", "created_at",
        )
        read_only_fields = ("id", "resume", "reviewer", "is_automated", "created_at")

    def validate(self, attrs):
        if not (attrs.get("strengths", "").strip() or attrs.get("improvements", "").strip()):
            raise serializers.ValidationError("Include written feedback in `strengths` and/or `improvements`.")
        attrs.setdefault("score", weighted_overall(attrs["category_scores"]))
        return attrs
