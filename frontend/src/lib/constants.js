// Mirrors backend enums (apps/jobs/models.py, apps/accounts/models.py, apps/resumes/models.py).

export const APPLICATION_STATUSES = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFER", label: "Offer" },
  { value: "REJECTED", label: "Rejected" },
];

export const WORK_MODES = [
  { value: "REMOTE", label: "Remote" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "ONSITE", label: "On-site" },
];

export const EXPERIENCE_LEVELS = [
  { value: "STUDENT", label: "Student / Intern" },
  { value: "ENTRY", label: "Entry level (0–2 yrs)" },
  { value: "MID", label: "Mid level (2–5 yrs)" },
  { value: "SENIOR", label: "Senior (5–10 yrs)" },
  { value: "LEAD", label: "Lead / Principal (10+ yrs)" },
];

export const RESUME_TEMPLATES = [
  { value: "ATS_CLEAN", label: "ATS Clean" },
  { value: "MODERN_SPLIT", label: "Modern Split" },
  { value: "EXECUTIVE", label: "Executive" },
];

export const ROLES = Object.freeze({
  USER: "USER",
  REVIEWER: "REVIEWER",
  ADMIN: "ADMIN",
});

export const ROLE_LABELS = {
  USER: "Member",
  REVIEWER: "Reviewer",
  ADMIN: "Admin",
};

export const labelFor = (list, value) => list.find((o) => o.value === value)?.label ?? value ?? "";
