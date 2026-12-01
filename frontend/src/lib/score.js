import { AlertTriangle, CheckCircle2, CircleAlert } from "lucide-react";

/** Score -> state. Meter fill carries severity; always paired with a text label. */
export function scoreTone(score) {
  if (score == null) return { label: "Not scored", fill: "bg-line-strong", track: "bg-surface-muted", text: "text-ink-subtle", icon: CircleAlert };
  if (score >= 80) return { label: "Strong", fill: "bg-success", track: "bg-success-soft", text: "text-success", icon: CheckCircle2 };
  if (score >= 60) return { label: "Needs work", fill: "bg-status-interview-dot", track: "bg-status-interview-bg", text: "text-status-interview-fg", icon: AlertTriangle };
  return { label: "Weak", fill: "bg-danger", track: "bg-danger-soft", text: "text-danger", icon: CircleAlert };
}
