from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.jobs.models import InterviewStage, JobApplication

User = get_user_model()
LIST = reverse("jobs:application-list")
INTERVIEWS = reverse("jobs:interview-list")


def detail(pk):
    return reverse("jobs:application-detail", args=[pk])


class Base(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.alice = User.objects.create_user("alice@x.io", "pw")
        cls.bob = User.objects.create_user("bob@x.io", "pw")
        cls.admin = User.objects.create_user("admin@x.io", "pw", role=User.Role.ADMIN)
        cls.reviewer = User.objects.create_user("rev@x.io", "pw", role=User.Role.REVIEWER)

    def make(self, user, **kw):
        defaults = {"company_name": "Acme", "role_title": "Engineer"}
        return JobApplication.objects.create(user=user, **{**defaults, **kw})

    def results(self, res):
        self.assertEqual(res.status_code, 200, res.data)
        return res.data["results"]


class CrudAndIsolationTests(Base):
    def test_create_sets_owner_from_request(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post(LIST, {"company_name": "Acme", "role_title": "SWE", "user": self.bob.pk}, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertEqual(JobApplication.objects.get().user, self.alice)
        self.assertEqual(res.data["status"], "SAVED")
        self.assertEqual(res.data["interview_count"], 0)

    def test_users_only_see_their_own(self):
        self.make(self.alice)
        bobs = self.make(self.bob)
        self.client.force_authenticate(self.alice)
        self.assertEqual(len(self.results(self.client.get(LIST))), 1)
        self.assertEqual(self.client.get(detail(bobs.pk)).status_code, 404)
        self.assertEqual(self.client.patch(detail(bobs.pk), {"notes": "x"}).status_code, 404)
        self.assertEqual(self.client.delete(detail(bobs.pk)).status_code, 404)

    def test_reviewer_has_no_access_to_applications(self):
        app = self.make(self.alice)
        self.client.force_authenticate(self.reviewer)
        self.assertEqual(self.results(self.client.get(LIST)), [])
        self.assertEqual(self.client.get(detail(app.pk)).status_code, 404)

    def test_admin_sees_all(self):
        self.make(self.alice), self.make(self.bob)
        self.client.force_authenticate(self.admin)
        self.assertEqual(len(self.results(self.client.get(LIST))), 2)

    def test_unauthenticated(self):
        self.assertEqual(self.client.get(LIST).status_code, 401)

    def test_patch_and_delete(self):
        app = self.make(self.alice)
        self.client.force_authenticate(self.alice)
        res = self.client.patch(detail(app.pk), {"status": "OFFER"}, format="json")
        self.assertEqual(res.data["status"], "OFFER")
        self.assertEqual(self.client.delete(detail(app.pk)).status_code, 204)


class ValidationTests(Base):
    def setUp(self):
        self.client.force_authenticate(self.alice)

    def post(self, **kw):
        return self.client.post(LIST, {"company_name": "A", "role_title": "B", **kw}, format="json")

    def test_salary_range(self):
        self.assertEqual(self.post(salary_min=200, salary_max=100).status_code, 400)
        self.assertEqual(self.post(salary_min=100, salary_max=200).status_code, 201)

    def test_salary_range_on_patch_uses_existing_values(self):
        app = self.make(self.alice, salary_min=100, salary_max=200)
        self.assertEqual(self.client.patch(detail(app.pk), {"salary_min": 300}, format="json").status_code, 400)

    def test_currency_normalised(self):
        self.assertEqual(self.post(currency="eur").data["currency"], "EUR")
        self.assertEqual(self.post(currency="euro").status_code, 400)

    def test_future_applied_date_rejected(self):
        self.assertEqual(self.post(applied_date=str(date.today() + timedelta(days=2))).status_code, 400)

    def test_applied_status_defaults_applied_date(self):
        self.assertEqual(self.post(status="APPLIED").data["applied_date"], str(timezone.localdate()))
        self.assertIsNone(self.post(status="SAVED").data["applied_date"])

    def test_invalid_choices(self):
        self.assertEqual(self.post(status="GHOSTED").status_code, 400)
        self.assertEqual(self.post(work_mode="MARS").status_code, 400)


class FilterSearchOrderPaginateTests(Base):
    def setUp(self):
        self.client.force_authenticate(self.alice)
        d = date(2026, 6, 1)
        self.a = self.make(self.alice, company_name="Stripe", role_title="Backend", status="APPLIED",
                           work_mode="REMOTE", applied_date=d, location="Dublin", salary_max=150000)
        self.b = self.make(self.alice, company_name="Figma", role_title="Frontend", status="INTERVIEW",
                           work_mode="HYBRID", applied_date=d + timedelta(days=30), notes="referral from Sam")
        self.c = self.make(self.alice, company_name="Linear", role_title="Fullstack", status="REJECTED",
                           work_mode="ONSITE", applied_date=d + timedelta(days=60))
        self.make(self.bob, company_name="Stripe", status="APPLIED")  # must never leak

    def ids(self, **params):
        return {r["id"] for r in self.results(self.client.get(LIST, params))}

    def test_status_multi(self):
        self.assertEqual(self.ids(status=["APPLIED", "INTERVIEW"]), {self.a.id, self.b.id})

    def test_work_mode(self):
        self.assertEqual(self.ids(work_mode="REMOTE"), {self.a.id})

    def test_date_range(self):
        self.assertEqual(self.ids(applied_date_after="2026-06-15", applied_date_before="2026-07-15"), {self.b.id})

    def test_salary_floor(self):
        self.assertEqual(self.ids(salary_min=100000), {self.a.id})

    def test_search_across_fields(self):
        self.assertEqual(self.ids(search="stripe"), {self.a.id})
        self.assertEqual(self.ids(search="dublin"), {self.a.id})
        self.assertEqual(self.ids(search="referral"), {self.b.id})
        self.assertEqual(self.ids(search="fullstack"), {self.c.id})

    def test_has_interviews(self):
        InterviewStage.objects.create(application=self.b, stage_name="Screen")
        InterviewStage.objects.create(application=self.b, stage_name="Onsite")
        self.assertEqual(self.ids(has_interviews="true"), {self.b.id})
        self.assertEqual(self.ids(has_interviews="false"), {self.a.id, self.c.id})
        row = self.results(self.client.get(LIST, {"has_interviews": "true"}))[0]
        self.assertEqual(row["interview_count"], 2)

    def test_ordering(self):
        rows = self.results(self.client.get(LIST, {"ordering": "applied_date"}))
        self.assertEqual([r["id"] for r in rows], [self.a.id, self.b.id, self.c.id])
        rows = self.results(self.client.get(LIST, {"ordering": "-company_name"}))
        self.assertEqual(rows[0]["company_name"], "Stripe")

    def test_pagination_envelope(self):
        res = self.client.get(LIST, {"page_size": 2})
        self.assertEqual(res.data["count"], 3)
        self.assertEqual(res.data["total_pages"], 2)
        self.assertEqual(len(res.data["results"]), 2)
        self.assertIsNotNone(res.data["next"])
        self.assertEqual(self.client.get(LIST, {"page_size": 500}).data["page_size"], 100)


class InterviewTests(Base):
    def setUp(self):
        self.app = self.make(self.alice)
        self.bobs_app = self.make(self.bob)

    def test_create_and_list_scoped(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post(INTERVIEWS, {"application": self.app.pk, "stage_name": "Phone screen"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        InterviewStage.objects.create(application=self.bobs_app, stage_name="Bob's")
        self.assertEqual(len(self.results(self.client.get(INTERVIEWS))), 1)
        self.assertEqual(self.client.get(LIST).data["results"][0]["interview_count"], 1)

    def test_cannot_attach_to_foreign_application(self):
        self.client.force_authenticate(self.alice)
        res = self.client.post(INTERVIEWS, {"application": self.bobs_app.pk, "stage_name": "x"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("application", res.data)

    def test_cannot_move_interview_to_foreign_application(self):
        iv = InterviewStage.objects.create(application=self.app, stage_name="x")
        self.client.force_authenticate(self.alice)
        url = reverse("jobs:interview-detail", args=[iv.pk])
        self.assertEqual(self.client.patch(url, {"application": self.bobs_app.pk}, format="json").status_code, 400)

    def test_cannot_read_foreign_interview(self):
        iv = InterviewStage.objects.create(application=self.bobs_app, stage_name="x")
        self.client.force_authenticate(self.alice)
        self.assertEqual(self.client.get(reverse("jobs:interview-detail", args=[iv.pk])).status_code, 404)

    def test_upcoming_filter_and_ordering(self):
        now = timezone.now()
        past = InterviewStage.objects.create(application=self.app, stage_name="past", scheduled_at=now - timedelta(days=1))
        soon = InterviewStage.objects.create(application=self.app, stage_name="soon", scheduled_at=now + timedelta(days=1))
        later = InterviewStage.objects.create(application=self.app, stage_name="later", scheduled_at=now + timedelta(days=5))
        self.client.force_authenticate(self.alice)
        ids = [r["id"] for r in self.results(self.client.get(INTERVIEWS, {"upcoming": "true"}))]
        self.assertEqual(ids, [soon.id, later.id])
        self.assertEqual([r["id"] for r in self.results(self.client.get(INTERVIEWS, {"upcoming": "false"}))], [past.id])

    def test_cascade_delete(self):
        InterviewStage.objects.create(application=self.app, stage_name="x")
        self.client.force_authenticate(self.alice)
        self.client.delete(detail(self.app.pk))
        self.assertFalse(InterviewStage.objects.exists())
