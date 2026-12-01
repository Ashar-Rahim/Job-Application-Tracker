import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import * as authApi from "@/api/auth";
import { refreshAccessToken, SessionExpiredError } from "@/api/client";
import { tokenStore } from "@/api/tokenStore";
import { queryClient } from "@/lib/queryClient";

import { AuthContext } from "./context";

/**
 * status:      "loading" | "authenticated" | "anonymous"
 * endReason:   why the last session ended — "expired" (refresh rejected), "logout",
 *              "unavailable" (API unreachable/erroring while restoring), or null.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.hasSessionHint() ? "loading" : "anonymous"));
  const [endReason, setEndReason] = useState(null);
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const endSession = useCallback((reason) => {
    queryClient.clear(); // never show one user's cached data to the next
    setUser(null);
    setStatus("anonymous");
    setEndReason(reason);
  }, []);

  /** Cookie -> access token -> /me. Used on boot and when another tab signs in. */
  const restore = useCallback(async () => {
    setStatus("loading");
    try {
      await refreshAccessToken();
      const me = await authApi.fetchMe();
      setUser(me);
      setStatus("authenticated");
      setEndReason(null);
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        endSession("expired");
      } else {
        // API unreachable, rate-limited or erroring: keep the hint so a retry can restore.
        setUser(null);
        setStatus("anonymous");
        setEndReason("unavailable");
      }
    }
  }, [endSession]);

  // Boot.
  useEffect(() => {
    if (tokenStore.hasSessionHint()) restore();
  }, [restore]);

  // Refresh rejected mid-session -> ProtectedRoute sends the user to /login.
  useEffect(() => tokenStore.onSessionExpired(() => endSession("expired")), [endSession]);

  // Cross-tab: follow sign-in / sign-out performed in another tab.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== tokenStore.SESSION_HINT_KEY) return;
      if (e.newValue === null && statusRef.current === "authenticated") {
        tokenStore.clear();
        endSession("logout");
      } else if (e.newValue === "1" && statusRef.current === "anonymous") {
        restore();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [endSession, restore]);

  const startSession = useCallback(({ access, user: me }) => {
    tokenStore.setAccess(access);
    setUser(me);
    setStatus("authenticated");
    setEndReason(null);
    return me;
  }, []);

  const login = useCallback(
    async (email, password) => startSession(await authApi.login(email, password)),
    [startSession],
  );

  const register = useCallback(async (payload) => startSession(await authApi.register(payload)), [startSession]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout(); // blacklist + clear the HttpOnly cookie server-side
    } catch {
      // Best effort: the local session ends regardless.
    } finally {
      tokenStore.clear();
      endSession("logout");
    }
  }, [endSession]);

  const updateProfile = useCallback(async (patch) => {
    const me = await authApi.updateMe(patch);
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      endReason,
      isAuthenticated: status === "authenticated",
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, status, endReason, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
