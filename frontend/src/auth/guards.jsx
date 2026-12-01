import { Navigate, Outlet, useLocation } from "react-router-dom";

import { FullPageSpinner } from "@/components/ui/Spinner";
import ForbiddenPage from "@/pages/ForbiddenPage";

import { hasRole, useAuth } from "./useAuth";

/**
 * Requires a session. On redirect it passes:
 *   from    where the user was, so login can send them back
 *   reason  "expired" | "logout" | "unavailable" — lets the login page explain why
 */
export function ProtectedRoute() {
  const { status, endReason } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageSpinner label="Restoring your session" />;
  if (status !== "authenticated") {
    const from = endReason === "logout" ? undefined : location;
    return <Navigate to="/login" replace state={{ from, reason: endReason }} />;
  }
  return <Outlet />;
}

/** Login/signup pages: bounce signed-in users to where they were going (or home). */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageSpinner label="Restoring your session" />;
  if (status === "authenticated") {
    return <Navigate to={location.state?.from?.pathname ?? "/"} replace />;
  }
  return <Outlet />;
}

/**
 * Restricts a route subtree to roles. Must sit inside <ProtectedRoute>.
 *   <Route element={<RoleGuard roles={["REVIEWER", "ADMIN"]} />}> ... </Route>
 */
export function RoleGuard({ roles }) {
  const { user } = useAuth();
  return hasRole(user, roles) ? <Outlet /> : <ForbiddenPage />;
}

/**
 * Inline role gate for buttons, panels, table columns:
 *   <Can roles={ROLES.ADMIN}><Button>Delete user</Button></Can>
 * UI-only — the API enforces the real permission.
 */
export function Can({ roles, fallback = null, children }) {
  const { user } = useAuth();
  return hasRole(user, roles) ? children : fallback;
}
