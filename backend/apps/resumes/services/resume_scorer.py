"""
Deterministic resume rating engine.

    result = score_resume(ResumeInput.from_resume(resume))
    result.overall          -> 0..100
    result.categories       -> {"impact_metrics": {...}, "ats_keywords": {...}, "structure_clarity": {...}}
    result.strengths        -> ["..."]
    result.improvements     -> ["..."]   (ordered by points lost — biggest wins first)

How it works
------------
Each category is a list of *checks*. A check awards 0..max_points and carries
a message for both outcomes. category score = earned / possible * 100;
overall = weighted mean of category scores (weights below).

Pure Python, no Django/DB access: same input → same output, trivial to test,
and an AI/LLM scorer can later be added as a second opinion with the same
output shape.
"""
from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from typing import Any, Iterable

from .keywords import ACTION_VERBS, CORE_SECTIONS, FIRST_PERSON, ROLE_KEYWORDS, WEAK_PHRASES

SCORER_VERSION = "1.0"

CATEGORY_WEIGHTS = {
    "impact_metrics": 0.40,
    "ats_keywords": 0.30,
    "structure_clarity": 0.30,
}
CATEGORY_LABELS = {
    "impact_metrics": "Impact & Metrics",
    "ats_keywords": "ATS & Keywords",
    "structure_clarity": "Structure & Clarity",
}

# Numbers, percentages, currency, multipliers ("3x"), magnitudes ("2M", "40k").
METRIC_RE = re.compile(
    r"(\d+(\.\d+)?\s?%|[$€£₹]\s?\d|\b\d+(\.\d+)?\s?(x|k|m|b|mm|bn)\b|\b\d{2,}\b|\b\d+\+)",
    re.IGNORECASE,
)
WORD_RE = re.compile(r"[A-Za-z][A-Za-z'+#./-]*")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ---------------------------------------------------------------------------
# Input
# ---------------------------------------------------------------------------
@dataclass
class ResumeInput:
    target_role: str = ""
    full_name: str = ""
    email: str = ""
    phone: str = ""
    summary: str = ""
    skills: list[str] = field(default_factory=list)
    experience: list[dict] = field(default_factory=list)
    education: list[dict] = field(default_factory=list)
    projects: list[dict] = field(default_factory=list)
    certifications: list[dict] = field(default_factory=list)

    @classmethod
    def from_resume(cls, resume) -> "ResumeInput":
        return cls(
            target_role=resume.effective_target_role,
            full_name=resume.full_name,
            email=resume.email,
            phone=resume.phone,
            summary=resume.summary or "",
            skills=list(resume.skills or []),
            experience=list(resume.experience or []),
            education=list(resume.education or []),
            projects=list(resume.projects or []),
            certifications=list(resume.certifications or []),
        )

    # Derived views -------------------------------------------------------
    @property
    def experience_bullets(self) -> list[str]:
        return [b.strip() for job in self.experience for b in job.get("bullets", []) if b and b.strip()]

    @property
    def project_bullets(self) -> list[str]:
        return [b.strip() for p in self.projects for b in p.get("bullets", []) if b and b.strip()]

    @property
    def all_bullets(self) -> list[str]:
        return self.experience_bullets + self.project_bullets

    def full_text(self) -> str:
        parts: list[str] = [self.summary, " ".join(self.skills), *self.all_bullets]
        for p in self.projects:
            parts += [p.get("description", ""), " ".join(p.get("technologies", []))]
        for job in self.experience:
            parts.append(job.get("title", ""))
        return " \n".join(x for x in parts if x).lower()


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------
@dataclass
class Check:
    id: str
    category: str
    label: str
    earned: float
    max_points: float
    message: str  # actionable feedback when not full marks; praise when full

    @property
    def passed(self) -> bool:
        return self.earned >= self.max_points * 0.8

    @property
    def lost(self) -> float:
        return self.max_points - self.earned

    def as_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d.update(earned=round(self.earned, 1), passed=self.passed)
        return d


@dataclass
class ScoreResult:
    overall: int
    categories: dict[str, dict[str, Any]]
    checks: list[Check]
    strengths: list[str]
    improvements: list[str]
    meta: dict[str, Any]

    def as_breakdown(self) -> dict[str, Any]:
        """JSON stored on Resume.rating_breakdown and returned by the API."""
        return {
            "version": SCORER_VERSION,
            "overall": self.overall,
            "categories": self.categories,
            "strengths": self.strengths,
            "improvements": self.improvements,
            "checks": [c.as_dict() for c in self.checks],
            "meta": self.meta,
        }

    def category_scores(self) -> dict[str, int]:
        return {k: v["score"] for k, v in self.categories.items()}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _ratio_points(ratio: float, max_points: float, full_at: float, zero_at: float = 0.0) -> float:
    """Linear ramp: zero_at -> 0 points, full_at -> max_points (clamped)."""
    if full_at <= zero_at:
        return max_points
    return max(0.0, min(1.0, (ratio - zero_at) / (full_at - zero_at))) * max_points


def _band_points(value: float, max_points: float, ideal: tuple[float, float], hard: tuple[float, float]) -> float:
    """Full points inside `ideal`, linear falloff to zero at the `hard` edges."""
    lo, hi = ideal
    hlo, hhi = hard
    if lo <= value <= hi:
        return max_points
    if value < lo:
        return max(0.0, (value - hlo) / (lo - hlo)) * max_points if lo > hlo else 0.0
    return max(0.0, (hhi - value) / (hhi - hi)) * max_points if hhi > hi else 0.0


def _words(text: str) -> list[str]:
    return WORD_RE.findall(text or "")


def _first_word(text: str) -> str:
    w = _words(text)
    return w[0].lower() if w else ""


def _has_keyword(text: str, kw: str) -> bool:
    # Whole-word match that tolerates punctuation inside keywords (node.js, ci/cd, a/b testing).
    return re.search(rf"(?<![\w]){re.escape(kw)}(?![\w])", text) is not None


def _pct(n: int, d: int) -> float:
    return n / d if d else 0.0


def detect_role_family(target_role: str) -> str | None:
    role = (target_role or "").lower()
    if not role:
        return None
    best, best_len = None, 0
    for family, (tokens, _) in ROLE_KEYWORDS.items():
        for t in tokens:
            if _has_keyword(role, t) and len(t) > best_len:
                best, best_len = family, len(t)
    return best


# ---------------------------------------------------------------------------
# Category: Impact & Metrics
# ---------------------------------------------------------------------------
def _impact_checks(r: ResumeInput) -> list[Check]:
    cat = "impact_metrics"
    bullets = r.experience_bullets
    n = len(bullets)
    checks: list[Check] = []

    if n == 0:
        return [
            Check("impact.bullets_present", cat, "Achievement bullets", 0, 40,
                  "Add 3–5 achievement bullets under each role — impact can't be assessed without them."),
        ]

    verb_hits = sum(1 for b in bullets if _first_word(b) in ACTION_VERBS)
    ratio = _pct(verb_hits, n)
    checks.append(Check(
        "impact.action_verbs", cat, "Strong action verbs", _ratio_points(ratio, 25, full_at=0.8, zero_at=0.2), 25,
        f"{verb_hits}/{n} bullets open with a strong action verb."
        if ratio >= 0.8 else
        f"Only {verb_hits}/{n} bullets open with a strong action verb. Start each with verbs like "
        "'Led', 'Shipped', 'Reduced', 'Automated'.",
    ))

    metric_hits = sum(1 for b in bullets if METRIC_RE.search(b))
    ratio = _pct(metric_hits, n)
    checks.append(Check(
        "impact.quantified", cat, "Quantified results", _ratio_points(ratio, 40, full_at=0.6, zero_at=0.1), 40,
        f"{metric_hits}/{n} bullets include measurable results."
        if ratio >= 0.6 else
        f"Only {metric_hits}/{n} bullets are quantified. Add numbers: %, $, time saved, users, scale "
        "(e.g. 'cut p95 latency 40%').",
    ))

    weak = [b for b in bullets if any(p in b.lower() for p in WEAK_PHRASES)]
    checks.append(Check(
        "impact.weak_phrases", cat, "Outcome-focused language",
        _ratio_points(1 - _pct(len(weak), n), 15, full_at=1.0, zero_at=0.5), 15,
        "Bullets describe outcomes, not duties."
        if not weak else
        f"{len(weak)} bullet(s) use duty phrasing like 'responsible for' / 'worked on'. "
        "Rewrite as what you achieved.",
    ))

    lengths = [len(_words(b)) for b in bullets]
    good_len = sum(1 for L in lengths if 8 <= L <= 30)
    ratio = _pct(good_len, n)
    checks.append(Check(
        "impact.bullet_length", cat, "Bullet length", _ratio_points(ratio, 20, full_at=0.85, zero_at=0.3), 20,
        "Bullets are concise and scannable (8–30 words)."
        if ratio >= 0.85 else
        f"{n - good_len} bullet(s) are too short to show impact or too long to scan. Aim for 8–30 words.",
    ))
    return checks


# ---------------------------------------------------------------------------
# Category: ATS & Keywords
# ---------------------------------------------------------------------------
def _ats_checks(r: ResumeInput) -> tuple[list[Check], dict[str, Any]]:
    cat = "ats_keywords"
    checks: list[Check] = []
    meta: dict[str, Any] = {}

    family = detect_role_family(r.target_role)
    meta["role_family"] = family
    if family:
        expected = ROLE_KEYWORDS[family][1]
        text = r.full_text()
        matched = [k for k in expected if _has_keyword(text, k)]
        missing = [k for k in expected if k not in matched]
        ratio = _pct(len(matched), len(expected))
        meta.update(matched_keywords=matched, missing_keywords=missing)
        checks.append(Check(
            "ats.role_alignment", cat, "Skill-to-role alignment",
            _ratio_points(ratio, 45, full_at=0.5, zero_at=0.1), 45,
            f"Strong keyword coverage for '{r.target_role}' ({len(matched)}/{len(expected)})."
            if ratio >= 0.5 else
            f"Low keyword coverage for '{r.target_role}' ({len(matched)}/{len(expected)}). "
            f"If accurate, add: {', '.join(missing[:6])}.",
        ))
    else:
        # Without a role we can't measure alignment; give partial credit only if there's content to align.
        has_content = bool(r.skills or r.experience_bullets)
        checks.append(Check(
            "ats.role_alignment", cat, "Skill-to-role alignment", 20 if has_content else 0, 45,
            "Set a target role on the resume (or your profile) so keywords can be checked against it."
            if not r.target_role else
            f"'{r.target_role}' isn't a recognised role family yet; keyword alignment was estimated.",
        ))

    k = len([s for s in r.skills if s and s.strip()])
    checks.append(Check(
        "ats.skills_count", cat, "Skills section depth", _band_points(k, 20, ideal=(8, 25), hard=(0, 45)), 20,
        f"Skills section lists {k} skills — a good range."
        if 8 <= k <= 25 else
        ("Add more concrete skills (8–25 is ideal) — ATS filters match on them."
         if k < 8 else f"{k} skills reads as keyword stuffing; trim to the 25 most relevant."),
    ))

    contact_points = 0
    missing_contact = []
    if r.full_name.strip():
        contact_points += 5
    else:
        missing_contact.append("name")
    if EMAIL_RE.match(r.email or ""):
        contact_points += 5
    else:
        missing_contact.append("email")
    if len(re.sub(r"\D", "", r.phone or "")) >= 7:
        contact_points += 5
    else:
        missing_contact.append("phone")
    checks.append(Check(
        "ats.contact", cat, "Parseable contact details", contact_points, 15,
        "Name, email and phone are present." if not missing_contact
        else f"Missing contact details: {', '.join(missing_contact)}.",
    ))

    present = {
        "summary": bool(r.summary.strip()),
        "experience": bool(r.experience),
        "education": bool(r.education),
        "skills": bool(r.skills),
    }
    missing_sections = [s for s in CORE_SECTIONS if not present[s]]
    checks.append(Check(
        "ats.standard_sections", cat, "Standard sections", 20 * _pct(4 - len(missing_sections), 4), 20,
        "All standard sections an ATS looks for are present." if not missing_sections
        else f"Missing standard section(s): {', '.join(missing_sections)}.",
    ))
    return checks, meta


# ---------------------------------------------------------------------------
# Category: Structure & Clarity
# ---------------------------------------------------------------------------
def _structure_checks(r: ResumeInput) -> list[Check]:
    cat = "structure_clarity"
    checks: list[Check] = []

    sw = len(_words(r.summary))
    checks.append(Check(
        "structure.summary_length", cat, "Summary length", _band_points(sw, 20, ideal=(30, 80), hard=(0, 160)), 20,
        f"Summary is a focused {sw} words." if 30 <= sw <= 80 else
        ("Add a 2–4 sentence summary (30–80 words) stating your focus and strongest result." if sw < 30
         else f"Summary is {sw} words — tighten to 30–80 so recruiters read it."),
    ))

    # Section balance: 2–6 bullets per role, nothing wildly over-weighted.
    roles = r.experience
    if roles:
        per_role = [len([b for b in job.get("bullets", []) if b and b.strip()]) for job in roles]
        balanced = sum(1 for c in per_role if 2 <= c <= 6)
        ratio = _pct(balanced, len(per_role))
        checks.append(Check(
            "structure.section_balance", cat, "Section balance", _ratio_points(ratio, 20, full_at=1.0), 20,
            "Each role has a balanced 2–6 bullets." if ratio == 1 else
            f"{len(per_role) - balanced} role(s) have too few (<2) or too many (>6) bullets. "
            "Give recent roles 3–6 and older roles 2–3.",
        ))
    else:
        checks.append(Check("structure.section_balance", cat, "Section balance", 0, 20,
                            "Add at least one experience entry (internships and freelance count)."))

    # Dates on experience and education.
    dated = [e for e in roles + r.education if e.get("start_date") and (e.get("end_date") or e.get("current"))]
    total = len(roles) + len(r.education)
    checks.append(Check(
        "structure.dates", cat, "Dates on every entry", 15 * _pct(len(dated), total) if total else 0, 15,
        "Every role and degree has dates." if total and len(dated) == total
        else "Add start and end dates (or 'Present') to every role and degree.",
    ))

    # Formatting hygiene.
    bullets = r.all_bullets
    text_blobs = [r.summary, *bullets]
    issues: list[str] = []
    pronoun_hits = sum(1 for t in text_blobs if any(w.lower() in FIRST_PERSON for w in _words(t)))
    if pronoun_hits:
        issues.append(f"first-person pronouns in {pronoun_hits} place(s)")
    if any("  " in t or t != t.strip() for t in text_blobs if t):
        issues.append("stray double spaces")
    if bullets:
        with_period = sum(1 for b in bullets if b.rstrip().endswith("."))
        if 0 < with_period < len(bullets):
            issues.append("inconsistent end-of-bullet punctuation")
    shouting = [w for t in text_blobs for w in _words(t) if len(w) > 4 and w.isupper() and w.isalpha()]
    if len(shouting) > 3:
        issues.append("excessive ALL-CAPS words")
    too_long = sum(1 for b in bullets if len(_words(b)) > 40)
    if too_long:
        issues.append(f"{too_long} bullet(s) over 40 words")
    if not any(text_blobs):
        checks.append(Check("structure.hygiene", cat, "Formatting hygiene", 0, 25,
                            "Add a summary and experience bullets so formatting can be assessed."))
    else:
        hygiene = max(0.0, 25 - 6 * len(issues))
        checks.append(Check(
            "structure.hygiene", cat, "Formatting hygiene", hygiene, 25,
            "Clean, consistent formatting." if not issues else "Fix: " + "; ".join(issues) + ".",
        ))

    # Supporting sections (projects / certifications) round out early-career resumes.
    extras = bool(r.projects) + bool(r.certifications)
    checks.append(Check(
        "structure.supporting_sections", cat, "Supporting sections", [10, 18, 20][extras], 20,
        "Projects and certifications add useful depth." if extras == 2 else
        "Consider adding a Projects or Certifications section to back up your skills.",
    ))
    return checks


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------
def _aggregate(checks: Iterable[Check], category: str) -> dict[str, Any]:
    own = [c for c in checks if c.category == category]
    earned = sum(c.earned for c in own)
    possible = sum(c.max_points for c in own) or 1
    return {
        "label": CATEGORY_LABELS[category],
        "score": round(100 * earned / possible),
        "weight": CATEGORY_WEIGHTS[category],
    }


def score_resume(r: ResumeInput) -> ScoreResult:
    ats, meta = _ats_checks(r)
    checks = _impact_checks(r) + ats + _structure_checks(r)

    categories = {cat: _aggregate(checks, cat) for cat in CATEGORY_WEIGHTS}
    overall = round(sum(c["score"] * c["weight"] for c in categories.values()))

    strengths = [c.message for c in sorted(checks, key=lambda c: -c.max_points) if c.earned >= c.max_points][:5]
    improvements = [c.message for c in sorted(checks, key=lambda c: -c.lost) if c.lost > 0.5]

    meta.update(bullet_count=len(r.experience_bullets), summary_words=len(_words(r.summary)))
    return ScoreResult(overall, categories, checks, strengths, improvements, meta)


def weighted_overall(category_scores: dict[str, int]) -> int:
    """Combine reviewer rubric scores with the same weights the engine uses."""
    return round(sum(category_scores[k] * w for k, w in CATEGORY_WEIGHTS.items()))
