import { clsx } from "clsx";
import { LogOut, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useMatches } from "react-router-dom";

import { useAuth } from "@/auth/useAuth";
import { Badge } from "@/components/ui/StatusPill";
import { ROLE_LABELS, ROLES } from "@/lib/constants";

import { Logo } from "./Logo";
import { navFor } from "./navigation";

function NavItems({ onNavigate }) {
  const { user } = useAuth();
  return (
    <nav aria-label="Main" className="space-y-6">
      {navFor(user).map((section) => (
        <div key={section.id}>
          {section.label && <div className="eyebrow mb-1.5 px-2.5">{section.label}</div>}
          <div className="space-y-0.5">
            {section.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  clsx(
                    "group flex items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-sm font-medium transition-colors",
                    isActive ? "bg-primary-soft text-primary" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={clsx("size-4", isActive ? "text-primary" : "text-ink-faint group-hover:text-ink-subtle")}
                      strokeWidth={1.9}
                    />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function UserCard() {
  const { user, logout } = useAuth();
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email;
  const initials = (name || "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("");

  return (
    <div className="flex items-center gap-3 border-t border-line px-4 py-4">
      <div className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{name}</div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <Badge tone={user?.role === ROLES.USER ? "neutral" : "primary"}>{ROLE_LABELS[user?.role] ?? user?.role}</Badge>
        </div>
      </div>
      <button
        type="button"
        onClick={logout}
        className="rounded-md p-1.5 text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

function SidebarContents({ onNavigate }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <NavItems onNavigate={onNavigate} />
      </div>
      <UserCard />
    </div>
  );
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  // Routes can opt into a wider canvas (e.g. the split-screen resume builder) via `handle: { wide: true }`.
  const wide = useMatches().some((m) => m.handle?.wide);

  // Close the mobile drawer on route change.
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-sidebar border-r border-line bg-surface lg:block">
        <SidebarContents />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="rounded-md p-2 text-ink-muted hover:bg-surface-muted"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface shadow-overlay">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3 rounded-md p-1.5 text-ink-faint hover:bg-surface-muted"
              aria-label="Close menu"
            >
              <X className="size-4" />
            </button>
            <SidebarContents onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-sidebar">
        <div className={clsx("mx-auto px-5 py-8 sm:px-8", wide ? "max-w-[100rem] lg:py-8" : "max-w-page lg:py-12")}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
