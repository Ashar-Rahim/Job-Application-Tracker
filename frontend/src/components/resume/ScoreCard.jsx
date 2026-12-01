import { useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import { AlertTriangle, CheckCircle2, MessageSquareText, Plus } from "lucide-react";

import { listReviews } from "@/api/resumes";
import { formatRelative } from "@/lib/format";
import { canonicalSkill } from "@/lib/skillCase";
import { scoreTone } from "@/lib/score";

export function Meter({ value, className }) {
  const tone = scoreTone(value);
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-full", tone.track, className)} aria-hidden>
      <div className={clsx("h-full rounded-full transition-[width] duration-500", tone.fill)} style={{ width: `${value ?? 0}%` }} />
    </div>
  );
}

const CATEGORY_ORDER = ["impact_metrics", "ats_keywords", "structure_clarity"];

/**
 * Rating panel: overall score, sub-scores, missing high-value elements (failed checks,
 * biggest point loss first), missing role keywords, strengths, and reviewer feedback.
 */
export function ScoreCard({ resumeId, score, onAddSkill, compact = false }) {
  const reviews = useQuery({
    queryKey: ["resumes", "reviews", String(resumeId)],
    queryFn: ({ signal }) => listReviews(resumeId, { signal }),
    enabled: !!resumeId && !compact,
  });

  if (!score) {
    return <div className="h-48 animate-pulse rounded-[var(--radius-card)] bg-surface-muted" />;
  }

  const tone = scoreTone(score.overall);
  const ToneIcon = tone.icon;
  const failed = [...score.checks].filter((c) => !c.passed).sort((a, b) => b.max_points - b.earned - (a.max_points - a.earned));
  const missingKeywords = score.meta?.missing_keywords ?? [];
  const human = (reviews.data?.results ?? []).filter((r) => !r.is_automated);

  return (
    <div className="space-y-6">
      {/* Overall */}
      <div className="flex items-end gap-4">
        <div className="text-5xl leading-none font-semibold tracking-tight text-ink" aria-label={`Overall score ${score.overall} out of 100`}>
          {score.overall}
          <span className="ml-1 text-base font-medium text-ink-faint">/100</span>
        </div>
        <div className={clsx("mb-1 inline-flex items-center gap-1 text-sm font-medium", tone.text)}>
          <ToneIcon className="size-4" /> {tone.label}
        </div>
      </div>
      <Meter value={score.overall} className="h-2" />

      {/* Sub-scores */}
      <dl className="space-y-3">
        {CATEGORY_ORDER.filter((k) => score.categories[k]).map((k) => {
          const c = score.categories[k];
          return (
            <div key={k}>
              <div className="flex items-baseline justify-between text-sm">
                <dt className="text-ink-muted">
                  {c.label} <span className="num text-xs text-ink-faint">· {Math.round(c.weight * 100)}%</span>
                </dt>
                <dd className="num font-semibold text-ink">{c.score}</dd>
              </div>
              <Meter value={c.score} className="mt-1.5" />
            </div>
          );
        })}
      </dl>

      {/* Missing high-value elements */}
      {failed.length > 0 && (
        <section>
          <h3 className="eyebrow mb-2">Top fixes</h3>
          <ul className="space-y-2">
            {failed.slice(0, compact ? 3 : 6).map((c) => (
              <li key={c.id} className="flex gap-2.5 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-status-interview-dot" aria-hidden />
                <div>
                  <div className="font-medium text-ink">
                    {c.label}{" "}
                    <span className="num text-xs font-normal text-ink-faint">+{Math.round(c.max_points - c.earned)} pts</span>
                  </div>
                  <div className="text-ink-muted">{c.message}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {missingKeywords.length > 0 && !compact && (
        <section>
          <h3 className="eyebrow mb-2">Keywords for {score.meta.role_family?.replace(/_/g, " ")} roles</h3>
          <p className="mb-2 text-xs text-ink-subtle">Add the ones you genuinely have — ATS filters match on them.</p>
          <div className="flex flex-wrap gap-1.5">
            {missingKeywords.slice(0, 12).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => onAddSkill?.(canonicalSkill(k))}
                disabled={!onAddSkill}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2 py-0.5 text-xs text-ink-muted hover:border-primary hover:text-primary"
              >
                <Plus className="size-3" /> {canonicalSkill(k)}
              </button>
            ))}
          </div>
        </section>
      )}

      {score.strengths?.length > 0 && !compact && (
        <section>
          <h3 className="eyebrow mb-2">What's working</h3>
          <ul className="space-y-1.5">
            {score.strengths.slice(0, 4).map((s) => (
              <li key={s} className="flex gap-2.5 text-sm text-ink-muted">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {s}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!compact && (
        <section>
          <h3 className="eyebrow mb-2">Reviewer feedback</h3>
          {human.length === 0 ? (
            <p className="text-sm text-ink-subtle">No reviewer feedback yet. Share this resume for review to get a mentor's rating.</p>
          ) : (
            <ul className="space-y-3">
              {human.map((r) => (
                <li key={r.id} className="rounded-[var(--radius-control)] border border-line p-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <MessageSquareText className="size-4 text-ink-faint" />
                      {r.reviewer ? [r.reviewer.first_name, r.reviewer.last_name].filter(Boolean).join(" ") || r.reviewer.email : "Former reviewer"}
                    </span>
                    <span className="num text-ink-muted">
                      <strong className="font-semibold text-ink">{r.score}</strong>/100 · {formatRelative(r.created_at)}
                    </span>
                  </div>
                  {r.strengths && <p className="mt-2 text-sm text-ink-muted"><span className="font-medium text-success">+ </span>{r.strengths}</p>}
                  {r.improvements && <p className="mt-1 text-sm text-ink-muted"><span className="font-medium text-status-interview-fg">→ </span>{r.improvements}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
