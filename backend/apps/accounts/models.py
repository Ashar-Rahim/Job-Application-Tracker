from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    """Manager for an email-as-username user model."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", User.Role.ADMIN)
        if not extra_fields["is_staff"] or not extra_fields["is_superuser"]:
            raise ValueError("Superuser must have is_staff=True and is_superuser=True.")
        return self._create_user(email, password, **extra_fields)

    def get_by_natural_key(self, email):
        # Case-insensitive login: "Jane@Example.com" == "jane@example.com".
        return self.get(**{f"{self.model.USERNAME_FIELD}__iexact": email})


class User(AbstractUser):
    """
    Application user. Authenticates by email; every tenant-owned record
    (applications, interviews, resumes) is scoped to a User.
    """

    class Role(models.TextChoices):
        USER = "USER", "User"
        REVIEWER = "REVIEWER", "Mentor / Reviewer"
        ADMIN = "ADMIN", "Admin"

    class ExperienceLevel(models.TextChoices):
        STUDENT = "STUDENT", "Student / Intern"
        ENTRY = "ENTRY", "Entry level (0–2 yrs)"
        MID = "MID", "Mid level (2–5 yrs)"
        SENIOR = "SENIOR", "Senior (5–10 yrs)"
        LEAD = "LEAD", "Lead / Principal (10+ yrs)"

    username = None
    email = models.EmailField("email address", unique=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.USER, db_index=True)

    # Profile metadata — used to tailor resume scoring and analytics.
    target_role = models.CharField(max_length=120, blank=True)
    experience_level = models.CharField(max_length=16, choices=ExperienceLevel.choices, blank=True)
    location = models.CharField(max_length=120, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    class Meta:
        ordering = ("-date_joined",)

    def __str__(self):
        return self.email

    @property
    def is_admin_role(self) -> bool:
        # Django superusers are always treated as app admins.
        return self.role == self.Role.ADMIN or self.is_superuser

    @property
    def is_reviewer(self) -> bool:
        return self.role == self.Role.REVIEWER
