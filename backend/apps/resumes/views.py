import copy

from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.renderers import BaseRenderer, JSONRenderer
from rest_framework.response import Response

from apps.core.permissions import CanInspectResume, CanRateResume, IsOwnerOrAdmin, is_admin, is_reviewer

from .filters import ResumeFilter
from .models import Resume, ResumeReview
from .serializers import ResumeListSerializer, ResumeReviewSerializer, ResumeSerializer
from .services.pdf import pdf_filename, render_resume_html, render_resume_pdf
from .services.resume_scorer import ResumeInput, score_resume


class PDFRenderer(BaseRenderer):
    """Lets clients send `Accept: application/pdf` without a 406 from content negotiation."""

    media_type = "application/pdf"
    format = "pdf"
    charset = None
    render_style = "binary"

    def render(self, data, accepted_media_type=None, renderer_context=None):
        # Only reached for error payloads; successful exports return HttpResponse directly.
        return data if isinstance(data, bytes) else JSONRenderer().render(data)


class ResumeViewSet(viewsets.ModelViewSet):
    """
    /api/resumes/                    GET list, POST create
    /api/resumes/{id}/               GET, PUT, PATCH, DELETE
    /api/resumes/{id}/rate/          POST   owner/admin — run automated scoring
    /api/resumes/{id}/reviews/       GET    owner/admin/permitted reviewer — rating history
                                     POST   reviewer/admin — submit rubric rating
    /api/resumes/{id}/pdf/           GET    owner/admin/permitted reviewer — download PDF (?size=A4|LETTER)

    Visibility: users see their own resumes; reviewers additionally see resumes
    shared for review or assigned to them (read-only); admins see everything.
    """

    owner_field = "user"
    filterset_class = ResumeFilter
    search_fields = ("title", "target_role", "full_name", "summary")
    ordering_fields = ("updated_at", "created_at", "title", "overall_score")
    ordering = ("-updated_at",)

    def get_queryset(self):
        user = self.request.user
        qs = Resume.objects.select_related("user").prefetch_related("assigned_reviewers")
        if is_admin(user):
            return qs
        if is_reviewer(user):
            # distinct(): the M2M join can duplicate rows.
            return qs.filter(Q(user=user) | Q(is_shared_for_review=True) | Q(assigned_reviewers=user)).distinct()
        return qs.filter(user=user)

    def get_serializer_class(self):
        if self.action == "list":
            return ResumeListSerializer
        if self.action == "reviews":
            return ResumeReviewSerializer
        return ResumeSerializer

    def get_permissions(self):
        if self.action in ("rate", "preview"):
            return [IsOwnerOrAdmin()]
        if self.action == "reviews" and self.request.method == "POST":
            return [CanRateResume()]
        return [CanInspectResume()]

    def perform_create(self, serializer):
        self._apply_score(serializer.save(user=self.request.user))

    def perform_update(self, serializer):
        self._apply_score(serializer.save())

    @staticmethod
    def _apply_score(resume):
        """
        Every save re-scores (the scorer is pure and fast), so overall_score and the
        dashboard never go stale. /rate/ additionally snapshots a score into history.
        update_fields excludes updated_at, so scoring isn't counted as an edit.
        """
        result = score_resume(ResumeInput.from_resume(resume))
        resume.overall_score = result.overall
        resume.rating_breakdown = result.as_breakdown()
        resume.scored_at = timezone.now()
        resume.save(update_fields=["overall_score", "rating_breakdown", "scored_at"])

    # -- Automated scoring -------------------------------------------------
    @action(detail=True, methods=["post"])
    def rate(self, request, pk=None):
        resume = self.get_object()
        result = score_resume(ResumeInput.from_resume(resume))

        resume.overall_score = result.overall
        resume.rating_breakdown = result.as_breakdown()
        resume.scored_at = timezone.now()
        # update_fields excludes updated_at, so scoring doesn't mark content as edited.
        resume.save(update_fields=["overall_score", "rating_breakdown", "scored_at"])

        review = ResumeReview.objects.create(
            resume=resume,
            is_automated=True,
            score=result.overall,
            category_scores=result.category_scores(),
            strengths="\n".join(result.strengths),
            improvements="\n".join(result.improvements),
        )
        return Response(
            {"review_id": review.id, "scored_at": resume.scored_at, **resume.rating_breakdown},
            status=status.HTTP_200_OK,
        )

    # -- Live preview (unsaved draft) -------------------------------------
    @action(detail=True, methods=["post"])
    def preview(self, request, pk=None):
        """
        POST /api/resumes/{id}/preview/?size=A4|LETTER   body: any subset of resume fields (the draft)
        -> {html, score}  — rendered with the same templates as the PDF and scored with the
        same engine, WITHOUT saving. Powers the builder's live preview + live rating panel.
        Invalid drafts return 400 with field errors (the client keeps its last good render).
        """
        resume = self.get_object()
        serializer = ResumeSerializer(resume, data=request.data, partial=True, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)

        draft = copy.copy(resume)  # in-memory only; never saved
        for field, value in serializer.validated_data.items():
            if field != "assigned_reviewers":
                setattr(draft, field, value)

        page_size = request.query_params.get("size", "A4")
        return Response(
            {
                "html": render_resume_html(draft, page_size=page_size, preview=True),
                "score": score_resume(ResumeInput.from_resume(draft)).as_breakdown(),
            }
        )

    # -- Reviewer ratings --------------------------------------------------
    @action(detail=True, methods=["get", "post"])
    def reviews(self, request, pk=None):
        resume = self.get_object()
        if request.method == "GET":
            qs = resume.reviews.select_related("reviewer")
            page = self.paginate_queryset(qs)
            data = ResumeReviewSerializer(page, many=True).data
            return self.get_paginated_response(data)

        serializer = ResumeReviewSerializer(data=request.data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        serializer.save(resume=resume, reviewer=request.user, is_automated=False)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    # -- PDF export --------------------------------------------------------
    @action(detail=True, methods=["get"], renderer_classes=[JSONRenderer, PDFRenderer])
    def pdf(self, request, pk=None):
        resume = self.get_object()
        page_size = request.query_params.get("size", "A4")
        pdf_bytes = render_resume_pdf(resume, page_size=page_size)

        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{pdf_filename(resume)}"'
        response["Content-Length"] = str(len(pdf_bytes))
        response["Cache-Control"] = "private, no-store"  # personal data
        return response

    def filter_queryset(self, queryset):
        # Filters/search/ordering only apply to the list endpoint.
        if self.action != "list":
            return queryset
        return super().filter_queryset(queryset)
