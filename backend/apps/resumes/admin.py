from django.contrib import admin

from .models import Resume, ResumeReview


class ResumeReviewInline(admin.TabularInline):
    model = ResumeReview
    extra = 0
    fields = ("created_at", "is_automated", "reviewer", "score", "category_scores")
    readonly_fields = fields
    can_delete = False


@admin.register(Resume)
class ResumeAdmin(admin.ModelAdmin):
    list_display = ("title", "user", "template_key", "overall_score", "is_shared_for_review", "updated_at")
    list_filter = ("template_key", "is_shared_for_review")
    search_fields = ("title", "full_name", "user__email", "target_role")
    raw_id_fields = ("user",)
    filter_horizontal = ("assigned_reviewers",)
    readonly_fields = ("overall_score", "rating_breakdown", "scored_at", "created_at", "updated_at")
    inlines = [ResumeReviewInline]


@admin.register(ResumeReview)
class ResumeReviewAdmin(admin.ModelAdmin):
    list_display = ("resume", "is_automated", "reviewer", "score", "created_at")
    list_filter = ("is_automated",)
    raw_id_fields = ("resume", "reviewer")
