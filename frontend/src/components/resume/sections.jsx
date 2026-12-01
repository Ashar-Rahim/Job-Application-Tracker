import { clsx } from "clsx";
import { Lightbulb, Plus, X } from "lucide-react";
import { useState } from "react";

import { Field, Input, Textarea } from "@/components/ui/Field";
import { withKey } from "@/hooks/useResumeDraft";
import { lintBullets, SUMMARY_WORDS, words } from "@/lib/bulletLint";
import { RESUME_TEMPLATES } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { removeAt, setAt } from "@/lib/list";
import { canonicalSkill } from "@/lib/skillCase";

import { BulletEditor, EntryList, MonthInput, TagInput } from "./editorKit";

/** Errors arrive keyed like "experience.0.company". */
const errAt = (errors, path) => errors[path];
const anyErrUnder = (errors, prefix) => Object.keys(errors).some((k) => k === prefix || k.startsWith(`${prefix}.`));

function SectionIntro({ title, children }) {
  return (
    <div className="mb-5">
      <h2 className="text-base font-semibold">{title}</h2>
      {children && <p className="mt-0.5 text-sm text-ink-subtle">{children}</p>}
    </div>
  );
}

function Tips({ title = "Writing tips", children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-5 rounded-[var(--radius-card)] border border-primary-ring/70 bg-primary-soft/50">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-primary-hover">
        <Lightbulb className="size-4" /> {title}
        <span className="ml-auto text-xs font-normal text-primary">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div className="space-y-2 px-4 pb-4 text-sm text-ink-muted">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Profile: template, title, target role, header/contact block, links
// ---------------------------------------------------------------------------
function TemplateThumb({ value }) {
  // Tiny schematic of each layout.
  const bar = (w, c = "bg-line-strong") => <div className={clsx("h-1 rounded-full", c)} style={{ width: w }} />;
  if (value === "MODERN_SPLIT")
    return (
      <div className="flex h-full flex-col gap-1 p-2">
        <div className="h-1.5 w-2/3 rounded-full bg-primary/70" />
        <div className="mt-0.5 border-t border-primary/50" />
        <div className="flex flex-1 gap-1.5 pt-1">
          <div className="flex w-1/3 flex-col gap-1">{bar("90%")}{bar("70%")}{bar("80%")}</div>
          <div className="flex flex-1 flex-col gap-1">{bar("100%")}{bar("90%")}{bar("95%")}{bar("70%")}</div>
        </div>
      </div>
    );
  if (value === "EXECUTIVE")
    return (
      <div className="flex h-full flex-col items-center gap-1 p-2">
        <div className="h-1.5 w-1/2 rounded-full bg-ink/70" />
        {bar("40%")}
        <div className="my-0.5 w-full border-t border-ink/40" />
        <div className="flex w-full flex-col gap-1">{bar("100%")}{bar("92%")}{bar("96%")}{bar("80%")}</div>
      </div>
    );
  return (
    <div className="flex h-full flex-col items-center gap-1 p-2">
      <div className="h-1.5 w-1/2 rounded-full bg-ink/80" />
      {bar("60%")}
      <div className="flex w-full flex-col gap-1 pt-1">
        <div className="border-b border-ink/60" />
        {bar("100%")}{bar("90%")}
        <div className="mt-0.5 border-b border-ink/60" />
        {bar("95%")}{bar("85%")}
      </div>
    </div>
  );
}

const TEMPLATE_NOTES = {
  ATS_CLEAN: "Single column. Safest for applicant tracking systems.",
  MODERN_SPLIT: "Sidebar layout with an indigo accent.",
  EXECUTIVE: "Classic serif for senior roles.",
};

export function ProfileSection({ draft, update, errors }) {
  const set = (k) => (e) => update({ [k]: e.target.value });
  return (
    <>
      <SectionIntro title="Profile">Choose a template and the details shown at the top of your resume.</SectionIntro>
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-[0.8125rem] font-medium">Template</legend>
          <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Template">
            {RESUME_TEMPLATES.map((t) => {
              const active = draft.template_key === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => update({ template_key: t.value })}
                  className={clsx(
                    "flex flex-col justify-start rounded-[var(--radius-card)] border p-2 text-left transition-colors",
                    active ? "border-primary ring-2 ring-primary-ring" : "border-line hover:border-line-strong",
                  )}
                >
                  <div className="aspect-[1/1.2] rounded-md border border-line bg-white"><TemplateThumb value={t.value} /></div>
                  <div className="mt-2 text-sm font-medium">{t.label}</div>
                  <div className="text-xs leading-4 text-ink-subtle">{TEMPLATE_NOTES[t.value]}</div>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Resume name" hint="Only you see this." error={errAt(errors, "title")}>
            {(p) => <Input {...p} value={draft.title} onChange={set("title")} />}
          </Field>
          <Field label="Target role" hint="Used to check keywords." error={errAt(errors, "target_role")}>
            {(p) => <Input {...p} value={draft.target_role} onChange={set("target_role")} placeholder="e.g. Backend Engineer" />}
          </Field>
        </div>

        <div className="border-t border-line pt-5">
          <h3 className="eyebrow mb-4">Header</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errAt(errors, "full_name")}>
              {(p) => <Input {...p} autoComplete="name" value={draft.full_name} onChange={set("full_name")} />}
            </Field>
            <Field label="Headline" error={errAt(errors, "headline")}>
              {(p) => <Input {...p} value={draft.headline} onChange={set("headline")} placeholder="Senior Backend Engineer · Payments" />}
            </Field>
            <Field label="Email" error={errAt(errors, "email")}>
              {(p) => <Input {...p} type="email" autoComplete="email" value={draft.email} onChange={set("email")} />}
            </Field>
            <Field label="Phone" error={errAt(errors, "phone")}>
              {(p) => <Input {...p} type="tel" autoComplete="tel" value={draft.phone} onChange={set("phone")} />}
            </Field>
            <Field label="Location" className="sm:col-span-2" error={errAt(errors, "location")}>
              {(p) => <Input {...p} value={draft.location} onChange={set("location")} placeholder="City, Country" />}
            </Field>
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-[0.8125rem] font-medium">Links</div>
          <div className="space-y-2">
            {draft.links.map((l, i) => (
              <div key={l._key ?? i}>
                <div className="flex gap-2">
                  <Input aria-label={`Link ${i + 1} label`} className="w-32" placeholder="GitHub" value={l.label ?? ""} onChange={(e) => update({ links: setAt(draft.links, i, { ...l, label: e.target.value }) })} />
                  <Input
                    aria-label={`Link ${i + 1} URL`}
                    type="url"
                    placeholder="https://…"
                    value={l.url ?? ""}
                    invalid={!!errAt(errors, `links.${i}.url`)}
                    onChange={(e) => update({ links: setAt(draft.links, i, { ...l, url: e.target.value }) })}
                  />
                  <button type="button" onClick={() => update({ links: removeAt(draft.links, i) })} className="rounded-md px-2 text-ink-faint hover:bg-danger-soft hover:text-danger" aria-label={`Remove link ${i + 1}`}>
                    <X className="size-4" />
                  </button>
                </div>
                {errAt(errors, `links.${i}.url`) && <p className="mt-1 text-[0.8125rem] text-danger">{errAt(errors, `links.${i}.url`)}</p>}
              </div>
            ))}
            {draft.links.length < 6 && (
              <button type="button" onClick={() => update({ links: [...draft.links, withKey({ label: "", url: "" })] })} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-sm font-medium text-primary hover:bg-primary-soft">
                <Plus className="size-3.5" /> Add link
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
export function SummarySection({ draft, update, errors }) {
  const n = words(draft.summary).length;
  const state = n === 0 ? "empty" : n < SUMMARY_WORDS.min ? "short" : n > SUMMARY_WORDS.max ? "long" : "ok";
  return (
    <>
      <SectionIntro title="Summary">Two to four sentences: your focus, your strongest result, what you want next.</SectionIntro>
      <Tips>
        <p><strong className="text-ink">Formula:</strong> [Role] with [N years] in [domain]. [Biggest quantified win]. [What you're looking for].</p>
        <p className="rounded-md bg-surface p-2 text-ink">“Backend engineer with 7 years building payment systems in Python and Go. Led a migration that cut deploy time from 2 hours to 9 minutes. Looking to own reliability for a high-scale platform.”</p>
        <p>Skip “I”, “me”, “my” — resumes are written in implied first person.</p>
      </Tips>
      <Field label="Summary" error={errAt(errors, "summary")}>
        {(p) => <Textarea {...p} rows={7} value={draft.summary} onChange={(e) => update({ summary: e.target.value })} />}
      </Field>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className={clsx(state === "ok" ? "text-success" : state === "empty" ? "text-ink-subtle" : "text-status-interview-fg")}>
          {state === "ok" && "Good length."}
          {state === "short" && `A bit short — aim for ${SUMMARY_WORDS.min}–${SUMMARY_WORDS.max} words.`}
          {state === "long" && `Long — tighten to ${SUMMARY_WORDS.max} words or fewer.`}
          {state === "empty" && "Recruiters read this first."}
        </span>
        <span className="num text-ink-faint">{formatNumber(n)} words</span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------
function DateRange({ item, patch, errors, prefix }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Start" error={errAt(errors, `${prefix}.start_date`)}>
        {(p) => <MonthInput {...p} value={item.start_date} onChange={(v) => patch({ start_date: v })} />}
      </Field>
      <Field label="End" error={errAt(errors, `${prefix}.end_date`)}>
        {(p) => (
          <div className="space-y-1.5">
            <MonthInput {...p} value={item.current ? "" : item.end_date} disabled={item.current} onChange={(v) => patch({ end_date: v })} />
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              <input type="checkbox" className="size-4 accent-primary" checked={!!item.current} onChange={(e) => patch({ current: e.target.checked, end_date: e.target.checked ? "" : item.end_date })} />
              I currently work / study here
            </label>
          </div>
        )}
      </Field>
    </div>
  );
}

function BulletStats({ bullets }) {
  const s = lintBullets(bullets);
  if (!s.total) return null;
  return (
    <p className="num mb-4 text-xs text-ink-subtle">
      {s.withMetric}/{s.total} bullets quantified · {s.withVerb}/{s.total} start with an action verb
      {s.weak > 0 && ` · ${s.weak} use duty phrasing`}
    </p>
  );
}

export function ExperienceSection({ draft, update, errors }) {
  const items = draft.experience;
  return (
    <>
      <SectionIntro title="Experience">Most recent first. 3–6 achievement bullets for recent roles, 2–3 for older ones.</SectionIntro>
      <Tips title="Bullet helper">
        <p><strong className="text-ink">Verb + what you did + measurable result.</strong> Every bullet is checked live against the same rules as the score.</p>
        <ul className="space-y-1">
          <li><span className="text-danger">✗</span> Responsible for the payments API</li>
          <li><span className="text-success">✓</span> Rebuilt the payments API, cutting p95 latency 43% for 1.2M daily requests</li>
          <li><span className="text-danger">✗</span> Worked on onboarding</li>
          <li><span className="text-success">✓</span> Redesigned onboarding, lifting week-1 activation from 31% to 46%</li>
        </ul>
        <p>Strong openers: Led, Shipped, Reduced, Automated, Built, Scaled, Migrated, Launched, Cut, Grew.</p>
        <p>No hard number? Use scale (users, requests, team size), time saved, or frequency.</p>
      </Tips>
      <BulletStats bullets={items.flatMap((e) => e.bullets ?? [])} />
      <EntryList
        items={items}
        onChange={(experience) => update({ experience })}
        blank={() => withKey({ title: "", company: "", location: "", start_date: "", end_date: "", current: false, bullets: [""] })}
        addLabel="Add experience"
        describe={(e) => ({ title: [e.title, e.company].filter(Boolean).join(" · "), subtitle: [e.start_date, e.current ? "Present" : e.end_date].filter(Boolean).join(" – ") })}
        errorsFor={(i) => anyErrUnder(errors, `experience.${i}`)}
        render={(e, i, patch) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Job title" required error={errAt(errors, `experience.${i}.title`)}>
                {(p) => <Input {...p} value={e.title} onChange={(ev) => patch({ title: ev.target.value })} />}
              </Field>
              <Field label="Company" required error={errAt(errors, `experience.${i}.company`)}>
                {(p) => <Input {...p} value={e.company} onChange={(ev) => patch({ company: ev.target.value })} />}
              </Field>
            </div>
            <Field label="Location" error={errAt(errors, `experience.${i}.location`)}>
              {(p) => <Input {...p} value={e.location ?? ""} onChange={(ev) => patch({ location: ev.target.value })} />}
            </Field>
            <DateRange item={e} patch={patch} errors={errors} prefix={`experience.${i}`} />
            <BulletEditor bullets={e.bullets ?? []} onChange={(bullets) => patch({ bullets })} error={errAt(errors, `experience.${i}.bullets`)} />
          </>
        )}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Education (+ certifications)
// ---------------------------------------------------------------------------
export function EducationSection({ draft, update, errors }) {
  return (
    <>
      <SectionIntro title="Education">Degrees, bootcamps and relevant coursework.</SectionIntro>
      <EntryList
        items={draft.education}
        onChange={(education) => update({ education })}
        blank={() => withKey({ institution: "", degree: "", field: "", start_date: "", end_date: "", current: false, grade: "", details: "" })}
        addLabel="Add education"
        describe={(e) => ({ title: e.institution, subtitle: [e.degree, e.field].filter(Boolean).join(", ") })}
        errorsFor={(i) => anyErrUnder(errors, `education.${i}`)}
        render={(e, i, patch) => (
          <>
            <Field label="Institution" required error={errAt(errors, `education.${i}.institution`)}>
              {(p) => <Input {...p} value={e.institution} onChange={(ev) => patch({ institution: ev.target.value })} />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Degree" error={errAt(errors, `education.${i}.degree`)}>
                {(p) => <Input {...p} value={e.degree ?? ""} onChange={(ev) => patch({ degree: ev.target.value })} placeholder="B.S." />}
              </Field>
              <Field label="Field of study" error={errAt(errors, `education.${i}.field`)}>
                {(p) => <Input {...p} value={e.field ?? ""} onChange={(ev) => patch({ field: ev.target.value })} placeholder="Computer Science" />}
              </Field>
            </div>
            <DateRange item={e} patch={patch} errors={errors} prefix={`education.${i}`} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Grade" error={errAt(errors, `education.${i}.grade`)}>
                {(p) => <Input {...p} value={e.grade ?? ""} onChange={(ev) => patch({ grade: ev.target.value })} placeholder="GPA 3.8" />}
              </Field>
              <Field label="Details" error={errAt(errors, `education.${i}.details`)}>
                {(p) => <Input {...p} value={e.details ?? ""} onChange={(ev) => patch({ details: ev.target.value })} placeholder="Honours, thesis…" />}
              </Field>
            </div>
          </>
        )}
      />

      <div className="mt-8 border-t border-line pt-6">
        <SectionIntro title="Certifications">Optional, but they back up your skills.</SectionIntro>
        <EntryList
          items={draft.certifications}
          onChange={(certifications) => update({ certifications })}
          blank={() => withKey({ name: "", issuer: "", date: "", url: "" })}
          addLabel="Add certification"
          describe={(c) => ({ title: c.name, subtitle: [c.issuer, c.date].filter(Boolean).join(" · ") })}
          errorsFor={(i) => anyErrUnder(errors, `certifications.${i}`)}
          render={(c, i, patch) => (
            <>
              <Field label="Name" required error={errAt(errors, `certifications.${i}.name`)}>
                {(p) => <Input {...p} value={c.name} onChange={(ev) => patch({ name: ev.target.value })} />}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Issuer" error={errAt(errors, `certifications.${i}.issuer`)}>
                  {(p) => <Input {...p} value={c.issuer ?? ""} onChange={(ev) => patch({ issuer: ev.target.value })} />}
                </Field>
                <Field label="Date" error={errAt(errors, `certifications.${i}.date`)}>
                  {(p) => <MonthInput {...p} value={c.date} onChange={(v) => patch({ date: v })} />}
                </Field>
              </div>
            </>
          )}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------
export function SkillsSection({ draft, update, errors, missingKeywords = [] }) {
  const n = draft.skills.length;
  const have = new Set(draft.skills.map((s) => s.toLowerCase()));
  const suggestions = missingKeywords.filter((k) => !have.has(k.toLowerCase())).slice(0, 12);
  return (
    <>
      <SectionIntro title="Skills">Concrete tools and techniques. 8–25 is the sweet spot.</SectionIntro>
      <TagInput label="Skills" value={draft.skills} onChange={(skills) => update({ skills })} placeholder="Type a skill and press Enter (or paste a comma-separated list)" />
      <div className="mt-2 flex justify-between text-xs">
        <span className={n >= 8 && n <= 25 ? "text-success" : "text-status-interview-fg"}>
          {n < 8 ? `Add ${8 - n} more for a solid skills section.` : n > 25 ? "That's a lot — keep the 25 most relevant." : "Good range."}
        </span>
        <span className="num text-ink-faint">{n} skills</span>
      </div>
      {errAt(errors, "skills") && <p className="mt-1 text-[0.8125rem] text-danger">{errAt(errors, "skills")}</p>}
      {suggestions.length > 0 && (
        <div className="mt-6">
          <h3 className="eyebrow mb-1">Suggested for your target role</h3>
          <p className="mb-2 text-xs text-ink-subtle">From the keyword check. Only add what you can talk about in an interview.</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((k) => (
              <button key={k} type="button" onClick={() => update({ skills: [...draft.skills, canonicalSkill(k)] })} className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2 py-0.5 text-xs text-ink-muted hover:border-primary hover:text-primary">
                <Plus className="size-3" /> {canonicalSkill(k)}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------
export function ProjectsSection({ draft, update, errors }) {
  return (
    <>
      <SectionIntro title="Projects">Side projects, open source, or notable work outside your job titles.</SectionIntro>
      <EntryList
        items={draft.projects}
        onChange={(projects) => update({ projects })}
        blank={() => withKey({ name: "", url: "", description: "", bullets: [], technologies: [] })}
        addLabel="Add project"
        describe={(p) => ({ title: p.name, subtitle: (p.technologies ?? []).join(" · ") })}
        errorsFor={(i) => anyErrUnder(errors, `projects.${i}`)}
        render={(pr, i, patch) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required error={errAt(errors, `projects.${i}.name`)}>
                {(p) => <Input {...p} value={pr.name} onChange={(ev) => patch({ name: ev.target.value })} />}
              </Field>
              <Field label="Link" error={errAt(errors, `projects.${i}.url`)}>
                {(p) => <Input {...p} type="url" value={pr.url ?? ""} onChange={(ev) => patch({ url: ev.target.value })} placeholder="https://…" />}
              </Field>
            </div>
            <Field label="One-line description" error={errAt(errors, `projects.${i}.description`)}>
              {(p) => <Input {...p} value={pr.description ?? ""} onChange={(ev) => patch({ description: ev.target.value })} />}
            </Field>
            <BulletEditor bullets={pr.bullets ?? []} onChange={(bullets) => patch({ bullets })} placeholder="Grew to 1.4k stars…" max={6} />
            <div>
              <div className="mb-1.5 text-[0.8125rem] font-medium">Technologies</div>
              <TagInput label="Technologies" value={pr.technologies ?? []} onChange={(technologies) => patch({ technologies })} placeholder="React, PostgreSQL…" max={20} />
            </div>
          </>
        )}
      />
    </>
  );
}
