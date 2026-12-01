"""
Resume -> PDF rendering via WeasyPrint.

Each template_key maps to templates/resumes/pdf/<key>.html, all extending
_base.html (shared @page rules, typography and section partials).
"""
from __future__ import annotations

import calendar
import re

from django.conf import settings
from django.template.loader import render_to_string
from django.utils.text import slugify

PAGE_SIZES = {"A4": "A4", "LETTER": "Letter"}
DATE_RE = re.compile(r"^(\d{4})(?:-(\d{2}))?(?:-\d{2})?$")


def format_date(value: str | None) -> str:
    """'2023-04' -> 'Apr 2023', '2023' -> '2023'; anything else passes through."""
    if not value:
        return ""
    m = DATE_RE.match(str(value).strip())
    if not m:
        return str(value)
    year, month = m.groups()
    return f"{calendar.month_abbr[int(month)]} {year}" if month and 1 <= int(month) <= 12 else year


def date_range(entry: dict) -> str:
    start = format_date(entry.get("start_date"))
    end = "Present" if entry.get("current") else format_date(entry.get("end_date"))
    if start and end:
        return f"{start} – {end}"
    return start or end


def _with_dates(items: list[dict]) -> list[dict]:
    return [{**item, "date_range": date_range(item)} for item in items or []]


def build_context(resume, page_size: str = "A4", preview: bool = False) -> dict:
    certs = [{**c, "date_display": format_date(c.get("date"))} for c in resume.certifications or []]
    return {
        "resume": resume,
        "page_size": PAGE_SIZES.get(page_size.upper(), "A4"),
        "contact": [x for x in (resume.email, resume.phone, resume.location) if x],
        "links": resume.links or [],
        "skills": [s for s in resume.skills or [] if s],
        "experience": _with_dates(resume.experience),
        "education": _with_dates(resume.education),
        "projects": resume.projects or [],
        "certifications": certs,
        "preview": preview,  # screen rendering: paper sheet on a grey canvas instead of @page
    }


def template_name(resume) -> str:
    return f"resumes/pdf/{resume.template_key.lower()}.html"


def render_resume_html(resume, page_size: str = "A4", preview: bool = False) -> str:
    return render_to_string(template_name(resume), build_context(resume, page_size, preview))


def render_resume_pdf(resume, page_size: str = "A4") -> bytes:
    # Imported lazily: WeasyPrint pulls in Pango/cairo and is slow to import.
    from weasyprint import HTML

    html = render_resume_html(resume, page_size)
    # base_url lets templates reference static assets (fonts/images) by relative path.
    return HTML(string=html, base_url=str(settings.BASE_DIR)).write_pdf()


def pdf_filename(resume) -> str:
    base = slugify(resume.full_name or resume.title) or f"resume-{resume.pk}"
    return f"{base}-resume.pdf"
