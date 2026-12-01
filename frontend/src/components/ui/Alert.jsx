import { clsx } from "clsx";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const TONES = {
  danger: { cls: "border-danger/20 bg-danger-soft text-danger", icon: AlertCircle, role: "alert" },
  success: { cls: "border-success/20 bg-success-soft text-success", icon: CheckCircle2, role: "status" },
  info: { cls: "border-primary-ring bg-primary-soft text-primary-hover", icon: Info, role: "status" },
};

export function Alert({ tone = "danger", children, className }) {
  const { cls, icon: Icon, role } = TONES[tone];
  return (
    <div role={role} className={clsx("flex gap-2.5 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-sm", cls, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
