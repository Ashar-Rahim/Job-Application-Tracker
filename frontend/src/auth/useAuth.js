import { useContext } from "react";

import { ROLES } from "@/lib/constants";

import { AuthContext } from "./context";

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** Role helpers. Server-side permissions are authoritative; these only shape the UI. */
export function hasRole(user, roles) {
  if (!user) return false;
  const allowed = Array.isArray(roles) ? roles : [roles];
  return allowed.includes(user.role);
}

export const isAdmin = (user) => hasRole(user, ROLES.ADMIN);
export const isReviewer = (user) => hasRole(user, [ROLES.REVIEWER, ROLES.ADMIN]);
