import copy

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.resumes.models import Resume, ResumeReview

from .fixtures import STRONG_RESUME, WEAK_RESUME

User = get_user_model()
LIST = reverse("resumes:resume-list")


def url(name, pk):
    return reverse(f"resumes:resume-{name}", args=[pk])


RUBRIC = {
    "category_scores": {"impact_metrics": 80, "ats_keywords": 70, "structure_clarity": 90},
    "strengths": "Clear metrics.",
    "improvements": "Tighten the summary.",
}


class Base(APITestCase):
    @classmethod
    def setUpTestData(cls):
        mk = User.objects.create_user
        cls.alice = mk("alice@x.io", "pw", target_role="Backend Engineer")
        cls.bob = mk("bob@x.io", "pw")
        cls.rev = mk("rev@x.io", "pw", role=User.Role.REVIEWER)
        cls.rev2 = mk("rev2@x.io", "pw", role=User.Role.REVIEWER)
        cls.admin = mk("admin@x.io", "pw", role=User.Role.ADMIN)

    def make(self, user=None, data=STRONG_RESUME, **kw):
        return Resume.objects.create(user=user or self.alice, **{**copy.deepcopy(data), **kw})


class CrudTests(Base):
    def test_create_full_resume(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post(LIST, STRONG_RESUME, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        r = Resume.objects.get()
        self.assertEqual(r.user, self.alice)
        self.assertEqual(r.experience[0]["company"], "Ledgerly")
        self.assertEqual(r.experience[0]["end_date"], "")  # current=True clears end_date
        self.assertIsNotNone(res.data["overall_score"])  # scored on save
        self.assertIn("categories", res.data["rating_breakdown"])

    def test_section_validation(self):
        self.client.force_authenticate(self.alice)
        bad = [
            {"experience": [{"title": "x"}]},  # missing company
            {"experience": [{"title": "x", "company": "y", "start_date": "2022-13"}]},
            {"experience": [{"title": "x", "company": "y", "start_date": "2022-05", "end_date": "2021-01"}]},
            {"links": [{"url": "javascript:alert(1)"}]},
            {"links": [{"url": "ftp://example.com"}]},
            {"template_key": "FANCY"},
            {"experience": [{"title": "x", "company": "y", "bullets": ["b"] * 13}]},
        ]
        for payload in bad:
            res = self.client.post(LIST, {"title": "t", **payload}, format="json")
            self.assertEqual(res.status_code, 400, payload)

    def test_patch_still_requires_item_fields(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        res = self.client.patch(url("detail", r.pk), {"experience": [{"title": "No company"}]}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("company", res.data["experience"][0])
        r.refresh_from_db()
        self.assertEqual(r.experience[0]["company"], "Ledgerly")  # unchanged

    def test_skills_deduped(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post(LIST, {"title": "t", "skills": ["Python", " python ", "", "SQL"]}, format="json")
        self.assertEqual(res.data["skills"], ["Python", "SQL"])

    def test_isolation_between_users(self):
        bobs = self.make(self.bob)
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.get(LIST).data["count"], 0)
        self.assertEqual(self.client.get(url("detail", bobs.pk)).status_code, 404)
        self.assertEqual(self.client.get(url("pdf", bobs.pk)).status_code, 404)
        self.assertEqual(self.client.post(url("rate", bobs.pk)).status_code, 404)

    def test_list_filters(self):
        self.make(overall_score=90, template_key="EXECUTIVE")
        self.make(overall_score=40)
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.get(LIST, {"min_score": 80}).data["count"], 1)
        self.assertEqual(self.client.get(LIST, {"template_key": "EXECUTIVE"}).data["count"], 1)


class SharingTests(Base):
    def test_reviewer_sees_shared_and_assigned_only_readonly(self):
        private = self.make()
        shared = self.make(is_shared_for_review=True)
        assigned = self.make()
        assigned.assigned_reviewers.add(self.rev)
        self.client.force_authenticate(self.rev)
        ids = {r["id"] for r in self.client.get(LIST).data["results"]}
        self.assertEqual(ids, {shared.id, assigned.id})
        self.assertEqual(self.client.get(url("detail", private.pk)).status_code, 404)
        self.assertEqual(self.client.get(url("detail", shared.pk)).status_code, 200)
        self.assertEqual(self.client.patch(url("detail", shared.pk), {"title": "x"}).status_code, 403)
        self.assertEqual(self.client.delete(url("detail", assigned.pk)).status_code, 403)

    def test_assigned_resume_hidden_from_other_reviewers(self):
        assigned = self.make()
        assigned.assigned_reviewers.add(self.rev)
        self.client.force_authenticate(self.rev2)
        self.assertEqual(self.client.get(url("detail", assigned.pk)).status_code, 404)

    def test_plain_user_cannot_see_shared(self):
        shared = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.bob)
        self.assertEqual(self.client.get(url("detail", shared.pk)).status_code, 404)

    def test_owner_assigns_reviewers_only_with_reviewer_role(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        ok = self.client.patch(url("detail", r.pk), {"assigned_reviewers": [self.rev.pk]}, format="json")
        self.assertEqual(ok.status_code, 200, ok.data)
        bad = self.client.patch(url("detail", r.pk), {"assigned_reviewers": [self.bob.pk]}, format="json")
        self.assertEqual(bad.status_code, 400)


class RateTests(Base):
    def test_owner_triggers_scoring(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        res = self.client.post(url("rate", r.pk))
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn("categories", res.data)
        self.assertIn("improvements", res.data)
        r.refresh_from_db()
        self.assertEqual(r.overall_score, res.data["overall"])
        self.assertFalse(r.score_is_stale)
        review = ResumeReview.objects.get()
        self.assertTrue(review.is_automated)
        self.assertIsNone(review.reviewer)

    def test_saving_rescores_automatically(self):
        self.client.force_authenticate(self.alice)
        created = self.client.post(LIST, STRONG_RESUME, format="json").data
        self.assertGreaterEqual(created["overall_score"], 85)
        self.assertFalse(created["score_is_stale"])
        res = self.client.patch(url("detail", created["id"]), {"experience": [], "summary": ""}, format="json")
        self.assertLess(res.data["overall_score"], created["overall_score"])
        self.assertFalse(res.data["score_is_stale"])
        self.assertEqual(ResumeReview.objects.count(), 0)  # only /rate/ writes history

    def test_weak_resume_rated_lower(self):
        strong, weak = self.make(), self.make(data=WEAK_RESUME)
        self.client.force_authenticate(self.alice)
        s = self.client.post(url("rate", strong.pk)).data["overall"]
        w = self.client.post(url("rate", weak.pk)).data["overall"]
        self.assertGreater(s, w + 40)

    def test_reviewer_cannot_trigger_owner_scoring(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev)
        self.assertEqual(self.client.post(url("rate", r.pk)).status_code, 403)

    def test_uses_profile_target_role_as_fallback(self):
        r = self.make(target_role="")
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.post(url("rate", r.pk)).data["meta"]["role_family"], "backend")


class ReviewTests(Base):
    def test_reviewer_rates_shared_resume(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev)
        res = self.client.post(url("reviews", r.pk), RUBRIC, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["score"], 80)  # 80*.4 + 70*.3 + 90*.3
        self.assertFalse(res.data["is_automated"])
        self.assertEqual(res.data["reviewer"]["email"], "rev@x.io")

    def test_reviewer_can_override_score(self):
        r = self.make()
        r.assigned_reviewers.add(self.rev)
        self.client.force_authenticate(self.rev)
        res = self.client.post(url("reviews", r.pk), {**RUBRIC, "score": 65}, format="json")
        self.assertEqual(res.data["score"], 65)

    def test_rubric_validation(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev)
        partial = {**RUBRIC, "category_scores": {"impact_metrics": 80}}
        self.assertEqual(self.client.post(url("reviews", r.pk), partial, format="json").status_code, 400)
        over = {**RUBRIC, "category_scores": {**RUBRIC["category_scores"], "ats_keywords": 101}}
        self.assertEqual(self.client.post(url("reviews", r.pk), over, format="json").status_code, 400)
        silent = {"category_scores": RUBRIC["category_scores"]}
        self.assertEqual(self.client.post(url("reviews", r.pk), silent, format="json").status_code, 400)

    def test_reviewer_cannot_rate_unshared(self):
        r = self.make()
        self.client.force_authenticate(self.rev)
        self.assertEqual(self.client.post(url("reviews", r.pk), RUBRIC, format="json").status_code, 404)

    def test_owner_cannot_rate_own(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.post(url("reviews", r.pk), RUBRIC, format="json").status_code, 403)

    def test_admin_can_rate_anything(self):
        r = self.make()
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(url("reviews", r.pk), RUBRIC, format="json").status_code, 201)

    def test_owner_reads_review_history(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev)
        self.client.post(url("reviews", r.pk), RUBRIC, format="json")
        self.client.force_authenticate(self.alice)
        self.client.post(url("rate", r.pk))
        res = self.client.get(url("reviews", r.pk))
        self.assertEqual(res.data["count"], 2)
        self.assertTrue(res.data["results"][0]["is_automated"])  # newest first

    def test_review_survives_reviewer_deletion_as_human(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev2)
        self.client.post(url("reviews", r.pk), RUBRIC, format="json")
        self.rev2.delete()
        review = ResumeReview.objects.get()
        self.assertIsNone(review.reviewer)
        self.assertFalse(review.is_automated)


class PdfTests(Base):
    def test_pdf_download_each_template(self):
        self.client.force_authenticate(self.alice)
        for key in ("ATS_CLEAN", "MODERN_SPLIT", "EXECUTIVE"):
            r = self.make(template_key=key)
            res = self.client.get(url("pdf", r.pk), {"size": "LETTER"})
            self.assertEqual(res.status_code, 200, key)
            self.assertEqual(res["Content-Type"], "application/pdf")
            self.assertEqual(res["Content-Disposition"], 'attachment; filename="jordan-rivera-resume.pdf"')
            self.assertIn("no-store", res["Cache-Control"])
            self.assertTrue(res.content.startswith(b"%PDF"))

    def test_pdf_with_accept_header(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        res = self.client.get(url("pdf", r.pk), HTTP_ACCEPT="application/pdf")
        self.assertEqual(res.status_code, 200)

    def test_pdf_minimal_resume_and_escaping(self):
        r = self.make(data={"title": "Bare <script>alert(1)</script>"})
        self.client.force_authenticate(self.alice)
        res = self.client.get(url("pdf", r.pk))
        self.assertEqual(res.status_code, 200)
        self.assertIn('filename="bare-scriptalert1script-resume.pdf"', res["Content-Disposition"])

    def test_shared_reviewer_can_download(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev)
        self.assertEqual(self.client.get(url("pdf", r.pk)).status_code, 200)


class PreviewTests(Base):
    def test_preview_renders_draft_without_saving(self):
        r = self.make(full_name="Jordan Rivera")
        self.client.force_authenticate(self.alice)
        res = self.client.post(url("preview", r.pk), {"full_name": "Draft Name", "template_key": "EXECUTIVE"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn("Draft Name", res.data["html"])
        self.assertIn("210mm", res.data["html"])  # screen sheet styles
        self.assertIn("18mm 19mm", res.data["html"])  # executive margins
        self.assertIn("categories", res.data["score"])
        r.refresh_from_db()
        self.assertEqual((r.full_name, r.template_key), ("Jordan Rivera", "ATS_CLEAN"))  # nothing saved

    def test_preview_score_reflects_draft(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        full = self.client.post(url("preview", r.pk), {}, format="json").data["score"]["overall"]
        gutted = self.client.post(url("preview", r.pk), {"experience": []}, format="json").data["score"]["overall"]
        self.assertGreater(full, gutted)

    def test_preview_escapes_user_html(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        res = self.client.post(url("preview", r.pk), {"summary": "<script>alert(1)</script>"}, format="json")
        self.assertNotIn("<script>alert(1)", res.data["html"])
        self.assertIn("&lt;script&gt;", res.data["html"])

    def test_preview_letter_size(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        self.assertIn("8.5in", self.client.post(url("preview", r.pk) + "?size=LETTER", {}, format="json").data["html"])

    def test_invalid_draft_returns_field_errors(self):
        r = self.make()
        self.client.force_authenticate(self.alice)
        res = self.client.post(url("preview", r.pk), {"experience": [{"title": "x"}]}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("experience", res.data)

    def test_preview_permissions(self):
        r = self.make(is_shared_for_review=True)
        self.client.force_authenticate(self.rev)
        self.assertEqual(self.client.post(url("preview", r.pk), {}, format="json").status_code, 403)
        self.client.force_authenticate(self.bob)
        self.assertEqual(self.client.post(url("preview", r.pk), {}, format="json").status_code, 404)
