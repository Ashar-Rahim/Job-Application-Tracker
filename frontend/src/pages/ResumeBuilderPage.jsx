import { clsx } from "clsx";
import { AlertCircle, ArrowLeft, Check, CloudUpload, Eye } from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { parseApiError } from "@/api/errors";
import { DownloadPdfButton } from "@/components/resume/DownloadPdfButton";
import { PreviewFrame } from "@/components/resume/PreviewFrame";
import { ScoreCard } from "@/components/resume/ScoreCard";
import {
  EducationSection,
  ExperienceSection,
  ProfileSection,
  ProjectsSection,
  SkillsSection,
  SummarySection,
} from "@/components/resume/sections";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Spinner } from "@/components/ui/Spinner";
import { useResumeDraft } from "@/hooks/useResumeDraft";
import { labelFor, RESUME_TEMPLATES } from "@/lib/constants";
import { formatRelative } from "@/lib/format";
import { estimatePages, PAGE_SIZE_OPTIONS } from "@/lib/pageSize";
import { scoreTone } from "@/lib/score";

const SECTIONS = [
  { id: "profile", label: "Profile", Component: ProfileSection, fields: ["title", "template_key", "target_role", "full_name", "headline", "email", "phone", "location", "links"] },
  { id: "summary", label: "Summary", Component: SummarySection, fields: ["summary"] },
  { id: "experience", label: "Experience", Component: ExperienceSection, fields: ["experience"] },
  { id: "education", label: "Education", Component: EducationSection, fields: ["education", "certifications"] },
  { id: "skills", label: "Skills", Component: SkillsSection, fields: ["skills"] },
  { id: "projects", label: "Projects", Component: ProjectsSection, fields: ["projects"] },
];

function SaveIndicator({ save }) {
  const map = {
    idle: null,
    pending: { icon: CloudUpload, text: "Unsaved changes", cls: "text-ink-subtle" },
    saving: { icon: Spinner, text: "Saving…", cls: "text-ink-subtle" },
    saved: { icon: Check, text: `Saved ${save.at ? formatRelative(save.at) : ""}`, cls: "text-success" },
    error: { icon: AlertCircle, text: "Not saved", cls: "text-danger" },
  };
  const s = map[save.status];
  if (!s) return null;
  const Icon = s.icon;
  return (
    <span role="status" className={clsx("inline-flex items-center gap-1.5 text-xs", s.cls)}>
      {Icon === Spinner ? <Spinner size="sm" label="Saving" /> : <Icon className="size-3.5" aria-hidden />} {s.text}
    </span>
  );
}

export default function ResumeBuilderPage() {
  const { id } = useParams();
  const { query, draft, update, flush, save, fieldErrors, preview, pageSize, setPageSize } = useResumeDraft(id);
  const [tab, setTab] = useState("profile");
  const [pane, setPane] = useState("preview");
  const [pages, setPages] = useState(1);
  const [notice, setNotice] = useState(null);

  const onMeasure = useCallback(
    (h) => setPages(estimatePages(h, pageSize, draft?.template_key === "EXECUTIVE" ? 18 : 16)),
    [pageSize, draft?.template_key],
  );

  if (query.isPending) return <div className="grid place-items-center py-32 text-ink-faint"><Spinner /></div>;
  if (query.isError)
    return (
      <Alert>
        {query.error?.response?.status === 404 ? "This resume doesn't exist or you don't have access to it." : parseApiError(query.error).message}
      </Alert>
    );
  if (!draft) return null;

  const score = preview.score;
  const tone = scoreTone(score?.overall);
  const errorTabs = new Set(
    SECTIONS.filter((s) => Object.keys(fieldErrors).some((k) => s.fields.includes(k.split(".")[0]))).map((s) => s.id),
  );
  const { Component } = SECTIONS.find((s) => s.id === tab);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/resumes" className="rounded-md p-1.5 text-ink-faint hover:bg-surface-muted hover:text-ink" aria-label="Back to resumes">
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold">{draft.title || "Untitled resume"}</h1>
            <div className="flex items-center gap-3 text-xs text-ink-subtle">
              <span>{labelFor(RESUME_TEMPLATES, draft.template_key)}</span>
              <SaveIndicator save={save} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Page size" className="w-32" options={PAGE_SIZE_OPTIONS} value={pageSize} onChange={(e) => setPageSize(e.target.value)} />
          <Button as={Link} to={`/resumes/${id}/preview`} variant="secondary" onClick={() => flush()}>
            <Eye className="size-4" /> Full preview
          </Button>
          <DownloadPdfButton resumeId={id} pageSize={pageSize} beforeDownload={flush} onError={setNotice} />
        </div>
      </div>

      {(notice || save.status === "error") && (
        <Alert>
          {notice ?? `${save.error} Changes are kept here and will save once the highlighted fields are fixed.`}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Left: editors */}
        <Card padded={false} className="min-w-0">
          <div role="tablist" aria-label="Resume sections" className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-3">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                role="tab"
                type="button"
                aria-selected={tab === s.id}
                aria-controls={`panel-${s.id}`}
                id={`tab-${s.id}`}
                onClick={() => setTab(s.id)}
                className={clsx(
                  "relative -mb-px shrink-0 rounded-t-md border-b-2 px-3 pt-1.5 pb-2.5 text-sm font-medium transition-colors",
                  tab === s.id ? "border-primary text-primary" : "border-transparent text-ink-subtle hover:text-ink",
                )}
              >
                {s.label}
                {errorTabs.has(s.id) && <span className="absolute top-1 right-0.5 size-1.5 rounded-full bg-danger" aria-label="has errors" />}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-6">
            <Component draft={draft} update={update} errors={fieldErrors} missingKeywords={score?.meta?.missing_keywords} />
          </div>
        </Card>

        {/* Right: live preview / rating */}
        <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <div className="mb-3 flex items-center justify-between gap-3">
            <SegmentedControl
              label="Right pane"
              options={[
                { value: "preview", label: "Preview" },
                { value: "score", label: score ? `Score · ${score.overall}` : "Score" },
              ]}
              value={pane}
              onChange={setPane}
            />
            {score && (
              <span className={clsx("text-xs font-medium", tone.text)}>
                {score.overall}/100 · {tone.label}
              </span>
            )}
          </div>

          {pane === "preview" ? (
            <div className="lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:rounded-md">
              <PreviewFrame html={preview.html} pageSize={pageSize} busy={preview.loading} onMeasure={onMeasure} />
              <p className="num mt-2 text-xs text-ink-subtle">
                ≈ {pages} page{pages === 1 ? "" : "s"} · {labelFor(RESUME_TEMPLATES, draft.template_key)} ·{" "}
                {PAGE_SIZE_OPTIONS.find((o) => o.value === pageSize)?.label}
                {pages > 2 && <span className="text-status-interview-fg"> · most recruiters prefer 1–2 pages</span>}
              </p>
            </div>
          ) : (
            <Card className="lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto">
              <ScoreCard resumeId={id} score={score} onAddSkill={(k) => update((d) => ({ ...d, skills: d.skills.some((s) => s.toLowerCase() === k.toLowerCase()) ? d.skills : [...d.skills, k] }))} />
              <label className="mt-6 flex items-start gap-2.5 border-t border-line pt-5 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={draft.is_shared_for_review} onChange={(e) => update({ is_shared_for_review: e.target.checked })} />
                <span>
                  <span className="font-medium text-ink">Share for review</span>
                  <span className="block text-ink-subtle">Mentors and reviewers can read this resume and leave a rubric rating.</span>
                </span>
              </label>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
