import { Plus } from "lucide-react";
import { useState } from "react";

import { StatTile } from "@/components/charts/StatTile";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusPill } from "@/components/ui/StatusPill";
import { APPLICATION_STATUSES, WORK_MODES } from "@/lib/constants";
import { formatDate, formatNumber, formatPercent, formatSalaryRange } from "@/lib/format";

/** Dev-only visual reference for the design system (route registered only in dev). */
const SWATCHES = [
  ["canvas", "bg-canvas"],
  ["surface", "bg-surface"],
  ["line", "bg-line"],
  ["ink", "bg-ink"],
  ["ink-muted", "bg-ink-muted"],
  ["primary", "bg-primary"],
  ["primary-soft", "bg-primary-soft"],
];

const ROWS = [
  { company: "Stripe", role: "Backend Engineer", status: "INTERVIEW", min: 165000, max: 210000, date: "2026-06-02" },
  { company: "Figma", role: "Frontend Engineer", status: "APPLIED", min: 140000, max: 180000, date: "2026-05-28" },
  { company: "Linear", role: "Product Engineer", status: "OFFER", min: 150000, max: 150000, date: "2026-05-11" },
  { company: "Notion", role: "Fullstack Engineer", status: "REJECTED", min: null, max: null, date: "2026-04-30" },
  { company: "Vercel", role: "Platform Engineer", status: "SAVED", min: 120000, max: 190000, date: null },
];

export default function StyleguidePage() {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-10">
      <PageHeader title="Design system" description="Tokens and components used across the app." />

      <section className="space-y-3">
        <h2 className="eyebrow">Colour</h2>
        <div className="flex flex-wrap gap-3">
          {SWATCHES.map(([name, cls]) => (
            <div key={name} className="w-28">
              <div className={`h-12 rounded-lg border border-line ${cls}`} />
              <div className="mt-1.5 font-mono text-xs text-ink-subtle">{name}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="eyebrow">Status</h2>
        <div className="flex flex-wrap items-center gap-2">
          {APPLICATION_STATUSES.map((s) => (
            <StatusPill key={s.value} status={s.value} />
          ))}
          <span className="mx-2 h-4 w-px bg-line" />
          {APPLICATION_STATUSES.map((s) => (
            <StatusPill key={s.value} status={s.value} size="sm" />
          ))}
          <span className="mx-2 h-4 w-px bg-line" />
          <Badge>Member</Badge>
          <Badge tone="primary">ATS Clean</Badge>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="eyebrow">Stats</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile label="Applications" value={formatNumber(128)} hint="+14 this month" />
          <StatTile label="Response rate" value={formatPercent(0.4286)} hint="54 of 126 applied" />
          <StatTile label="Interviews" value={formatNumber(23)} hint="3 upcoming" />
          <StatTile label="Avg. resume score" value="81" hint="Best 94" />
        </div>
      </section>

      <Card padded={false}>
        <div className="p-6 pb-4">
          <CardHeader title="Table" description="Tabular numerals keep salaries and dates aligned." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-line bg-canvas text-left">
                <th className="eyebrow px-6 py-2.5 font-semibold">Company</th>
                <th className="eyebrow px-6 py-2.5 font-semibold">Status</th>
                <th className="eyebrow px-6 py-2.5 text-right font-semibold">Salary</th>
                <th className="eyebrow px-6 py-2.5 text-right font-semibold">Applied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ROWS.map((r) => (
                <tr key={r.company} className="hover:bg-canvas/70">
                  <td className="px-6 py-3.5">
                    <div className="font-medium">{r.company}</div>
                    <div className="text-ink-subtle">{r.role}</div>
                  </td>
                  <td className="px-6 py-3.5"><StatusPill status={r.status} /></td>
                  <td className="num px-6 py-3.5 text-right">{formatSalaryRange(r.min, r.max)}</td>
                  <td className="num px-6 py-3.5 text-right text-ink-muted">{formatDate(r.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader title="Form controls" />
          <Field label="Company" required>{(p) => <Input {...p} placeholder="Acme Inc." />}</Field>
          <Field label="Work mode" hint="Where the role is based.">
            {(p) => <Select {...p} options={WORK_MODES} placeholder="Select…" />}
          </Field>
          <Field label="Salary max" error="Must be greater than or equal to salary min.">
            {(p) => <Input {...p} className="num" defaultValue="90000" />}
          </Field>
          <Field label="Notes">{(p) => <Textarea {...p} rows={3} placeholder="Referral from…" />}</Field>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Buttons & feedback" />
          <div className="flex flex-wrap gap-2">
            <Button><Plus className="size-4" /> Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Delete</Button>
            <Button loading>Saving</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary">Small</Button>
            <Button size="lg">Large</Button>
          </div>
          <Alert>Incorrect email or password.</Alert>
          <Alert tone="success">Resume scored — 87 / 100.</Alert>
          <Button variant="secondary" onClick={() => setOpen(true)}>Open modal</Button>
        </Card>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Delete application?"
        description="This also deletes its interview stages."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => setOpen(false)}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">This can't be undone.</p>
      </Modal>
    </div>
  );
}
