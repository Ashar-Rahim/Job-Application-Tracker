from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models
from django.db.models import F, Q


class JobApplication(models.Model):
    class WorkMode(models.TextChoices):
        REMOTE = "REMOTE", "Remote"
        HYBRID = "HYBRID", "Hybrid"
        ONSITE = "ONSITE", "On-site"

    class Status(models.TextChoices):
        SAVED = "SAVED", "Saved"
        APPLIED = "APPLIED", "Applied"
        INTERVIEW = "INTERVIEW", "Interview"
        OFFER = "OFFER", "Offer"
        REJECTED = "REJECTED", "Rejected"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="job_applications"
    )
    company_name = models.CharField(max_length=200)
    role_title = models.CharField(max_length=200)
    job_url = models.URLField(max_length=500, blank=True)
    location = models.CharField(max_length=200, blank=True)
    work_mode = models.CharField(max_length=8, choices=WorkMode.choices, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.SAVED)

    salary_min = models.PositiveIntegerField(null=True, blank=True, validators=[MinValueValidator(0)])
    salary_max = models.PositiveIntegerField(null=True, blank=True, validators=[MinValueValidator(0)])
    currency = models.CharField(
        max_length=3,
        default="USD",
        validators=[RegexValidator(r"^[A-Z]{3}$", "Use a 3-letter ISO 4217 code, e.g. USD.")],
    )

    applied_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-updated_at",)
        indexes = [
            models.Index(fields=["user", "status"]),
            models.Index(fields=["user", "-updated_at"]),
            models.Index(fields=["user", "applied_date"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(salary_min__isnull=True) | Q(salary_max__isnull=True) | Q(salary_min__lte=F("salary_max")),
                name="jobapp_salary_min_lte_max",
            ),
        ]

    def __str__(self):
        return f"{self.role_title} @ {self.company_name}"


class InterviewStage(models.Model):
    application = models.ForeignKey(JobApplication, on_delete=models.CASCADE, related_name="interviews")
    stage_name = models.CharField(max_length=120)  # e.g. "Phone screen", "Onsite loop"
    scheduled_at = models.DateTimeField(null=True, blank=True)
    interviewer = models.CharField(max_length=200, blank=True)
    feedback = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        # Unscheduled stages sort last.
        ordering = (F("scheduled_at").asc(nulls_last=True), "created_at")
        indexes = [models.Index(fields=["application", "scheduled_at"])]

    def __str__(self):
        return f"{self.stage_name} — {self.application}"
