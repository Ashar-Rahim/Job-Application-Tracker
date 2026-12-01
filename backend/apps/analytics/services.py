"""
Dashboard aggregations. Pure ORM, scoped to one user; every block is a
single aggregate query (no per-row Python loops over the DB).

Definitions (current-state based — there is no status-history table yet):
  applied      = applications that left SAVED (status != SAVED)
  responded    = applied AND (status in INTERVIEW/OFFER/REJECTED OR has ≥1 interview stage)
  interviewed  = applied AND (status in INTERVIEW/OFFER OR has ≥1 interview stage)
  offers       = status == OFFER
Rates are fractions 0..1 rounded to 4 dp, or null when the denominator is 0.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from django.db.models import Avg, Count, DateField, Exists, Max, OuterRef, Q
from django.db.models.functions import Coalesce, TruncDate, TruncMonth, TruncWeek
from django.utils import timezone

from apps.jobs.models import InterviewStage, JobApplication
from apps.resumes.models import Resume

Status = JobApplication.Status
TRUNC = {"month": TruncMonth, "week": TruncWeek}
DEFAULT_BUCKETS = {"month": 12, "week": 12}
MAX_BUCKETS = 104  # two years of weeks


@dataclass(frozen=True)
class Params:
    date_from: date | None = None
    date_to: date | None = None
    interval: str = "month"


# ---------------------------------------------------------------------------
# Period helpers
# ---------------------------------------------------------------------------
def period_start(d: date, interval: str) -> date:
    return d.replace(day=1) if interval == "month" else d - timedelta(days=d.weekday())


def next_period(d: date, interval: str) -> date:
    if interval == "week":
        return d + timedelta(weeks=1)
    return date(d.year + (d.month == 12), d.month % 12 + 1, 1)


def shift_back(d: date, interval: str, n: int) -> date:
    if interval == "week":
        return d - timedelta(weeks=n)
    months = d.year * 12 + (d.month - 1) - n
    return date(months // 12, months % 12 + 1, 1)


def timeline_window(params: Params) -> tuple[date, date]:
    end = params.date_to or timezone.localdate()
    start = params.date_from or shift_back(period_start(end, params.interval), params.interval,
                                           DEFAULT_BUCKETS[params.interval] - 1)
    return start, end


def iter_periods(start: date, end: date, interval: str):
    p = period_start(start, interval)
    while p <= end:
        yield p
        p = next_period(p, interval)


def _rate(num: int, den: int) -> float | None:
    return round(num / den, 4) if den else None


# ---------------------------------------------------------------------------
# Blocks
# ---------------------------------------------------------------------------
def applications_qs(user, params: Params):
    qs = JobApplication.objects.filter(user=user)
    # Range filters apply to the *activity date*: applied_date, or the day the row
    # was created for SAVED applications (which have no applied_date yet).
    if params.date_from or params.date_to:
        qs = qs.annotate(activity_date=Coalesce("applied_date", TruncDate("created_at")))
    if params.date_from:
        qs = qs.filter(activity_date__gte=params.date_from)
    if params.date_to:
        qs = qs.filter(activity_date__lte=params.date_to)
    return qs


def status_breakdown(apps_qs) -> list[dict]:
    counts = dict(apps_qs.values_list("status").annotate(n=Count("id")).order_by())
    # Every status in pipeline order, zero-filled, so the UI can render a stable funnel.
    return [{"status": s.value, "label": s.label, "count": counts.get(s.value, 0)} for s in Status]


def conversion(apps_qs) -> dict:
    has_interview = Exists(InterviewStage.objects.filter(application=OuterRef("pk")))
    applied = ~Q(status=Status.SAVED)
    agg = apps_qs.annotate(has_iv=has_interview).aggregate(
        total=Count("id"),
        applied=Count("id", filter=applied),
        responded=Count(
            "id",
            filter=applied & (Q(status__in=[Status.INTERVIEW, Status.OFFER, Status.REJECTED]) | Q(has_iv=True)),
        ),
        interviewed=Count("id", filter=applied & (Q(status__in=[Status.INTERVIEW, Status.OFFER]) | Q(has_iv=True))),
        offers=Count("id", filter=Q(status=Status.OFFER)),
        rejected=Count("id", filter=Q(status=Status.REJECTED)),
        active=Count("id", filter=Q(status__in=[Status.APPLIED, Status.INTERVIEW])),
    )
    return {
        "counts": agg,
        "response_rate": _rate(agg["responded"], agg["applied"]),
        "interview_rate": _rate(agg["interviewed"], agg["applied"]),
        "offer_rate": _rate(agg["offers"], agg["applied"]),
        "interview_to_offer_rate": _rate(agg["offers"], agg["interviewed"]),
    }


def timeline_series(user, params: Params) -> dict:
    start, end = timeline_window(params)
    trunc = TRUNC[params.interval]

    # Applications and offers share one grouped query. Offers are bucketed by
    # applied_date (no status-change timestamps are stored yet).
    app_rows = list(  # list(): evaluate once, iterate twice
        JobApplication.objects.filter(user=user, applied_date__gte=start, applied_date__lte=end)
        .annotate(period=trunc("applied_date"))
        .values("period")
        .annotate(n=Count("id"), offers=Count("id", filter=Q(status=Status.OFFER)))
        .order_by()
    )
    apps = {r["period"]: r["n"] for r in app_rows}
    offers = {r["period"]: r["offers"] for r in app_rows}
    interviews = dict(
        InterviewStage.objects.filter(
            application__user=user, scheduled_at__date__gte=start, scheduled_at__date__lte=end
        )
        .annotate(period=trunc("scheduled_at", output_field=DateField()))
        .values_list("period")
        .annotate(n=Count("id"))
        .order_by()
    )

    def key(d):
        # Some backends return datetimes from Trunc on DateTimeField; normalise to date.
        return d.date() if hasattr(d, "date") and callable(d.date) else d

    apps, interviews, offers = ({key(k): v for k, v in m.items()} for m in (apps, interviews, offers))
    points = [
        {
            "period": p.isoformat(),
            "applications": apps.get(p, 0),
            "interviews": interviews.get(p, 0),
            "offers": offers.get(p, 0),
        }
        for p in iter_periods(start, end, params.interval)
    ]
    return {"interval": params.interval, "from": start.isoformat(), "to": end.isoformat(), "points": points}


def resume_stats(user) -> dict:
    agg = Resume.objects.filter(user=user).aggregate(
        total=Count("id"),
        scored=Count("id", filter=Q(overall_score__isnull=False)),
        average_score=Avg("overall_score"),  # Avg ignores NULLs (unscored resumes)
        best_score=Max("overall_score"),
    )
    if agg["average_score"] is not None:
        agg["average_score"] = round(agg["average_score"], 1)
    latest = (
        Resume.objects.filter(user=user, overall_score__isnull=False)
        .order_by("-scored_at", "-updated_at")
        .values("id", "title", "overall_score", "scored_at")
        .first()
    )
    agg["latest"] = (
        {**latest, "scored_at": latest["scored_at"].isoformat() if latest["scored_at"] else None} if latest else None
    )
    return agg


def upcoming_interviews(user) -> int:
    return InterviewStage.objects.filter(application__user=user, scheduled_at__gte=timezone.now()).count()


def build_summary(user, params: Params) -> dict:
    apps_qs = applications_qs(user, params)
    conv = conversion(apps_qs)
    return {
        "range": {
            "from": params.date_from.isoformat() if params.date_from else None,
            "to": params.date_to.isoformat() if params.date_to else None,
        },
        "totals": {
            "applications": conv["counts"]["total"],
            "active": conv["counts"]["active"],
            "upcoming_interviews": upcoming_interviews(user),
        },
        "status_breakdown": status_breakdown(apps_qs),
        "conversion": conv,
        "timeline_series": timeline_series(user, params),
        "resumes": resume_stats(user),
    }
