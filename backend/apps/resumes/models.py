from django.conf import settings
from django.core.validators import MaxValueValidator
from django.db import models
from django.db.models import Q


class Resume(models.Model):
    """
    A structured resume. Section content is stored as validated JSON lists
    (see serializers.py for each item's schema) — resumes are always read and
    written as a whole document, so relational tables would add joins without
    adding query value.
    """

    class Template(models.TextChoices):
        ATS_CLEAN = "ATS_CLEAN", "ATS Clean"
        MODERN_SPLIT = "MODERN_SPLIT", "Modern Split"
        EXECUTIVE = "EXECUTIVE", "Executive"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="resumes")
    title = models.CharField(max_length=200, help_text="Internal name, e.g. 'Backend — fintech'.")
    template_key = models.CharField(max_length=16, choices=Template.choices, default=Template.ATS_CLEAN)
    target_role = models.CharField(
        max_length=120, blank=True, help_text="Role this resume targets. Falls back to the user's profile."
    )

    # Header / contact block (rendered at the top of the PDF).
    full_name = models.CharField(max_length=150, blank=True)
    headline = models.CharField(max_length=200, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    location = models.CharField(max_length=120, blank=True)
    links = models.JSONField(default=list, blank=True)  # [{label, url}]

    # Sections.
    summary = models.TextField(blank=True)
    skills = models.JSONField(default=list, blank=True)  # ["Python", "PostgreSQL", ...]
    experience = models.JSONField(default=list, blank=True)
    education = models.JSONField(default=list, blank=True)
    projects = models.JSONField(default=list, blank=True)
    certifications = models.JSONField(default=list, blank=True)

    # Latest automated score (see services/resume_scorer.py).
    overall_score = models.PositiveSmallIntegerField(null=True, blank=True, validators=[MaxValueValidator(100)])
    rating_breakdown = models.JSONField(default=dict, blank=True)
    scored_at = models.DateTimeField(null=True, blank=True)

    # Review sharing (contract used by apps.core.permissions).
    is_shared_for_review = models.BooleanField(default=False)
    assigned_reviewers = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="assigned_resumes",
        limit_choices_to={"role": "REVIEWER"},
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-updated_at",)
        indexes = [models.Index(fields=["user", "-updated_at"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(overall_score__isnull=True) | Q(overall_score__lte=100), name="resume_score_lte_100"
            )
        ]

    def __str__(self):
        return self.title

    @property
    def effective_target_role(self) -> str:
        return self.target_role or getattr(self.user, "target_role", "") or ""

    @property
    def score_is_stale(self) -> bool:
        """True if the resume content changed after the last automated score."""
        return self.scored_at is None or self.updated_at > self.scored_at


class ResumeReview(models.Model):
    """
    One rating of a resume: either an automated scorer run (is_automated=True,
    reviewer NULL) or a rubric rating by a reviewer/admin. `is_automated` is
    stored explicitly so a human review stays human if its reviewer is deleted.
    """

    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="reviews")
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="resume_reviews"
    )
    is_automated = models.BooleanField(default=False)
    score = models.PositiveSmallIntegerField(validators=[MaxValueValidator(100)])
    # Per-category ratings: {"impact_metrics": 0-100, "ats_keywords": 0-100, "structure_clarity": 0-100}
    category_scores = models.JSONField(default=dict, blank=True)
    strengths = models.TextField(blank=True)
    improvements = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [models.Index(fields=["resume", "-created_at"])]
        constraints = [
            models.CheckConstraint(condition=Q(score__lte=100), name="review_score_lte_100"),
            # Automated runs never have a reviewer.
            models.CheckConstraint(
                condition=Q(is_automated=False) | Q(reviewer__isnull=True), name="review_automated_has_no_reviewer"
            ),
        ]

    def __str__(self):
        who = "auto" if self.is_automated else self.reviewer
        return f"{self.resume} — {self.score} ({who})"
