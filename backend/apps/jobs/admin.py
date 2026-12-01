from django.contrib import admin

from .models import InterviewStage, JobApplication


class InterviewStageInline(admin.TabularInline):
    model = InterviewStage
    extra = 0


@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display = ("role_title", "company_name", "user", "status", "work_mode", "applied_date", "updated_at")
    list_filter = ("status", "work_mode")
    search_fields = ("company_name", "role_title", "location", "user__email")
    raw_id_fields = ("user",)
    date_hierarchy = "applied_date"
    inlines = [InterviewStageInline]


@admin.register(InterviewStage)
class InterviewStageAdmin(admin.ModelAdmin):
    list_display = ("stage_name", "application", "scheduled_at", "interviewer")
    search_fields = ("stage_name", "interviewer", "application__company_name")
    raw_id_fields = ("application",)
