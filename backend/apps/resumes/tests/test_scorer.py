from django.test import SimpleTestCase

from apps.resumes.services.resume_scorer import (
    CATEGORY_WEIGHTS,
    ResumeInput,
    detect_role_family,
    score_resume,
    weighted_overall,
)

from .fixtures import STRONG_RESUME, WEAK_RESUME

SECTION_KEYS = ("target_role", "full_name", "email", "phone", "summary", "skills",
                "experience", "education", "projects", "certifications")


def make(data) -> ResumeInput:
    return ResumeInput(**{k: data[k] for k in SECTION_KEYS if k in data})


class ScorerTests(SimpleTestCase):
    def test_strong_resume_scores_high(self):
        result = score_resume(make(STRONG_RESUME))
        self.assertGreaterEqual(result.overall, 85, result.improvements)
        for cat in result.categories.values():
            self.assertGreaterEqual(cat["score"], 75)

    def test_weak_resume_scores_low_with_actionable_feedback(self):
        result = score_resume(make(WEAK_RESUME))
        self.assertLess(result.overall, 40)
        text = " ".join(result.improvements).lower()
        for expected in ("quantified", "action verb", "responsible for", "first-person", "email", "education"):
            self.assertIn(expected, text)

    def test_empty_resume_is_zeroish_and_does_not_crash(self):
        result = score_resume(ResumeInput())
        self.assertLess(result.overall, 15)
        self.assertTrue(result.improvements)

    def test_deterministic(self):
        a, b = score_resume(make(STRONG_RESUME)), score_resume(make(STRONG_RESUME))
        self.assertEqual(a.as_breakdown(), b.as_breakdown())

    def test_breakdown_shape(self):
        b = score_resume(make(STRONG_RESUME)).as_breakdown()
        self.assertEqual(set(b["categories"]), set(CATEGORY_WEIGHTS))
        self.assertEqual(b["categories"]["impact_metrics"]["label"], "Impact & Metrics")
        self.assertTrue(all({"id", "earned", "max_points", "passed", "message"} <= set(c) for c in b["checks"]))
        self.assertEqual(b["meta"]["role_family"], "backend")

    def test_overall_is_weighted_mean(self):
        r = score_resume(make(STRONG_RESUME))
        self.assertEqual(r.overall, weighted_overall(r.category_scores()))

    def test_quantification_moves_score(self):
        base = make(STRONG_RESUME)
        no_numbers = make(STRONG_RESUME)
        no_numbers.experience = [
            {**job, "bullets": ["Improved the system for the team" for _ in job["bullets"]]}
            for job in base.experience
        ]
        self.assertLess(
            score_resume(no_numbers).categories["impact_metrics"]["score"],
            score_resume(base).categories["impact_metrics"]["score"] - 30,
        )

    def test_role_alignment_reports_missing_keywords(self):
        data = make(STRONG_RESUME)
        data.target_role = "Frontend Developer"
        r = score_resume(data)
        self.assertEqual(r.meta["role_family"], "frontend")
        self.assertIn("typescript", r.meta["missing_keywords"])

    def test_unknown_role_gets_partial_credit_and_hint(self):
        data = make(STRONG_RESUME)
        data.target_role = ""
        r = score_resume(data)
        check = next(c for c in r.checks if c.id == "ats.role_alignment")
        self.assertEqual(check.earned, 20)
        self.assertIn("Set a target role", check.message)

    def test_role_family_detection(self):
        self.assertEqual(detect_role_family("Senior Full-Stack Engineer"), "fullstack")
        self.assertEqual(detect_role_family("Site Reliability Engineer"), "devops")
        self.assertEqual(detect_role_family("Machine Learning Engineer"), "ml_engineer")
        self.assertIsNone(detect_role_family("Chef"))
