from datetime import date, datetime, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.analytics.services import iter_periods, shift_back
from apps.jobs.models import InterviewStage, JobApplication
from apps.resumes.models import Resume

User = get_user_model()
URL = reverse("analytics:summary")
TODAY = date(2026, 6, 15)  # a Monday-free mid-month date keeps bucket maths obvious
S = JobApplication.Status


def aware(y, m, d):
    return timezone.make_aware(datetime(y, m, d, 10, 0))


@mock.patch("django.utils.timezone.localdate", return_value=TODAY)
class SummaryTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.alice = User.objects.create_user("alice@x.io", "pw")
        cls.bob = User.objects.create_user("bob@x.io", "pw")
        cls.admin = User.objects.create_user("admin@x.io", "pw", role=User.Role.ADMIN)

        def app(status, applied, user=None):
            return JobApplication.objects.create(
                user=user or cls.alice, company_name="Co", role_title="Eng", status=status, applied_date=applied
            )

        app(S.SAVED, None)
        app(S.APPLIED, date(2026, 6, 2))
        app(S.APPLIED, date(2026, 6, 10))
        # Rejected after an interview -> counts as responded AND interviewed.
        rej_iv = app(S.REJECTED, date(2026, 5, 3))
        InterviewStage.objects.create(application=rej_iv, stage_name="Screen", scheduled_at=aware(2026, 5, 20))
        app(S.REJECTED, date(2026, 5, 4))  # silent rejection: responded, not interviewed
        iv = app(S.INTERVIEW, date(2026, 4, 1))
        InterviewStage.objects.create(application=iv, stage_name="Onsite", scheduled_at=aware(2026, 6, 12))
        app(S.OFFER, date(2026, 3, 9))
        app(S.APPLIED, date(2025, 1, 5))  # outside the default 12-month window
        app(S.OFFER, date(2026, 6, 1), user=cls.bob)  # other tenant — must never count

        Resume.objects.create(user=cls.alice, title="a", overall_score=80, scored_at=aware(2026, 6, 1))
        Resume.objects.create(user=cls.alice, title="b", overall_score=61, scored_at=aware(2026, 6, 10))
        Resume.objects.create(user=cls.alice, title="unscored")
        Resume.objects.create(user=cls.bob, title="bob", overall_score=10)

    def get(self, as_user=None, **params):
        self.client.force_authenticate(as_user or self.alice)
        return self.client.get(URL, params)

    def test_requires_auth(self, _):
        self.assertEqual(self.client.get(URL).status_code, 401)

    def test_status_breakdown_all_statuses_in_order(self, _):
        data = self.get().data
        self.assertEqual(
            [(r["status"], r["count"]) for r in data["status_breakdown"]],
            [("SAVED", 1), ("APPLIED", 3), ("INTERVIEW", 1), ("OFFER", 1), ("REJECTED", 2)],
        )
        self.assertEqual(data["totals"]["applications"], 8)
        self.assertEqual(data["totals"]["active"], 4)

    def test_conversion_rates(self, _):
        conv = self.get().data["conversion"]
        c = conv["counts"]
        # applied = 7 (all but SAVED); responded = 2 rejected + interview + offer = 4;
        # interviewed = interview + offer + rejected-with-interview = 3; offers = 1
        self.assertEqual((c["applied"], c["responded"], c["interviewed"], c["offers"]), (7, 4, 3, 1))
        self.assertEqual(conv["response_rate"], round(4 / 7, 4))
        self.assertEqual(conv["interview_rate"], round(3 / 7, 4))
        self.assertEqual(conv["offer_rate"], round(1 / 7, 4))
        self.assertEqual(conv["interview_to_offer_rate"], round(1 / 3, 4))

    def test_rates_null_when_nothing_applied(self, _):
        fresh = User.objects.create_user("new@x.io", "pw")
        data = self.get(fresh).data
        self.assertIsNone(data["conversion"]["response_rate"])
        self.assertIsNone(data["resumes"]["average_score"])
        self.assertEqual(len(data["timeline_series"]["points"]), 12)

    def test_resume_average_ignores_unscored_and_other_users(self, _):
        r = self.get().data["resumes"]
        latest = r.pop("latest")
        self.assertEqual(r, {"total": 3, "scored": 2, "average_score": 70.5, "best_score": 80})
        self.assertEqual((latest["title"], latest["overall_score"]), ("b", 61))  # most recently scored

    def test_monthly_timeline_zero_filled(self, _):
        tl = self.get().data["timeline_series"]
        self.assertEqual(tl["interval"], "month")
        self.assertEqual((tl["from"], tl["to"]), ("2025-07-01", "2026-06-15"))
        pts = {p["period"]: p for p in tl["points"]}
        self.assertEqual(len(pts), 12)
        self.assertEqual(pts["2026-06-01"], {"period": "2026-06-01", "applications": 2, "interviews": 1, "offers": 0})
        self.assertEqual(pts["2026-05-01"]["applications"], 2)
        self.assertEqual(pts["2026-05-01"]["interviews"], 1)
        self.assertEqual(pts["2026-03-01"]["offers"], 1)
        self.assertEqual(pts["2025-08-01"]["applications"], 0)
        self.assertNotIn("2025-01-01", pts)

    def test_weekly_timeline(self, _):
        tl = self.get(interval="week", **{"from": "2026-05-25", "to": "2026-06-14"}).data["timeline_series"]
        self.assertEqual([p["period"] for p in tl["points"]], ["2026-05-25", "2026-06-01", "2026-06-08"])
        self.assertEqual([p["applications"] for p in tl["points"]], [0, 1, 1])  # Jun 2 (wk Jun 1), Jun 10 (wk Jun 8)
        self.assertEqual([p["interviews"] for p in tl["points"]], [0, 0, 1])  # Jun 12

    def test_date_range_filters_totals(self, _):
        data = self.get(**{"from": "2026-05-01", "to": "2026-05-31"}).data
        self.assertEqual(data["totals"]["applications"], 2)
        self.assertEqual(data["conversion"]["counts"]["responded"], 2)
        self.assertEqual(data["range"], {"from": "2026-05-01", "to": "2026-05-31"})
        self.assertEqual(len(data["timeline_series"]["points"]), 1)

    def test_param_validation(self, _):
        self.assertEqual(self.get(interval="day").status_code, 400)
        self.assertEqual(self.get(**{"from": "2026-06-10", "to": "2026-06-01"}).status_code, 400)
        self.assertEqual(self.get(**{"from": "not-a-date"}).status_code, 400)
        self.assertEqual(self.get(interval="week", **{"from": "2020-01-01"}).status_code, 400)  # >104 buckets

    def test_tenant_isolation_and_admin_override(self, _):
        self.assertEqual(self.get(self.bob).data["totals"]["applications"], 1)
        self.assertEqual(self.get(self.bob, user=self.alice.pk).status_code, 403)
        self.assertEqual(self.get(self.admin, user=self.alice.pk).data["totals"]["applications"], 8)
        self.assertEqual(self.get(self.admin, user=999999).status_code, 400)

    def test_query_count_is_constant(self, _):
        self.client.force_authenticate(self.alice)
        # auth forced (no user query): conversion, breakdown, 2× timeline, resume aggregate, latest resume, upcoming
        with self.assertNumQueries(7):
            self.client.get(URL)


class PeriodHelperTests(TestCase):
    def test_shift_back_months_across_year(self):
        self.assertEqual(shift_back(date(2026, 2, 1), "month", 3), date(2025, 11, 1))
        self.assertEqual(shift_back(date(2026, 6, 1), "month", 11), date(2025, 7, 1))

    def test_iter_periods_week_starts_monday(self):
        weeks = list(iter_periods(date(2026, 6, 3), date(2026, 6, 20), "week"))
        self.assertEqual(weeks, [date(2026, 6, 1), date(2026, 6, 8), date(2026, 6, 15)])
        self.assertTrue(all(w.weekday() == 0 for w in weeks))

    def test_iter_periods_month_december_rollover(self):
        months = list(iter_periods(date(2025, 11, 20), date(2026, 2, 1), "month"))
        self.assertEqual(months, [date(2025, 11, 1), date(2025, 12, 1), date(2026, 1, 1), date(2026, 2, 1)])


class SavedInRangeTests(APITestCase):
    def test_saved_applications_count_by_created_date_in_ranges(self):
        user = User.objects.create_user("s@x.io", "pw")
        JobApplication.objects.create(user=user, company_name="Co", role_title="Eng", status=S.SAVED)  # created today
        self.client.force_authenticate(user)
        today = timezone.localdate()
        data = self.client.get(URL, {"from": str(today - timedelta(days=7)), "to": str(today)}).data
        self.assertEqual(data["status_breakdown"][0], {"status": "SAVED", "label": "Saved", "count": 1})
        old = self.client.get(URL, {"from": "2020-01-01", "to": "2020-12-31"}).data
        self.assertEqual(old["status_breakdown"][0]["count"], 0)
