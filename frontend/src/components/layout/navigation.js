import { Briefcase, ClipboardCheck, FileText, LayoutDashboard, Users } from "lucide-react";

import { hasRole } from "@/auth/useAuth";
import { ROLES } from "@/lib/constants";

/**
 * Single source of truth for the sidebar. A section or item with `roles` is shown
 * only to those roles; the matching routes are guarded by <RoleGuard> in App.jsx.
 */
export const NAV_SECTIONS = [
  {
    id: "main",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/applications", label: "Applications", icon: Briefcase },
      { to: "/resumes", label: "Resumes", icon: FileText },
    ],
  },
  {
    id: "review",
    label: "Review",
    roles: [ROLES.REVIEWER, ROLES.ADMIN],
    items: [{ to: "/reviews", label: "Review queue", icon: ClipboardCheck }],
  },
  {
    id: "admin",
    label: "Admin",
    roles: [ROLES.ADMIN],
    items: [{ to: "/manage/users", label: "Users & roles", icon: Users }],
  },
];

export function navFor(user) {
  return NAV_SECTIONS.filter((s) => !s.roles || hasRole(user, s.roles))
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.roles || hasRole(user, i.roles)) }))
    .filter((s) => s.items.length > 0);
}
