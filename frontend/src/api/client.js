/**
 * Axios instance with JWT handling.
 *
 *  Request interceptor
 *    - While a refresh is in flight, every new request WAITS (queued) and then
 *      goes out with the fresh token — nothing is sent with a token we know is stale.
 *    - If the access token is missing/about to expire, refresh first (proactive),
 *      saving a guaranteed 401 round-trip.
 *
 *  Response interceptor
 *    - 401 from a protected endpoint -> join (or start) the single refresh, then
 *      replay the original request once with the new token.
 *    - If the token was already rotated by a concurrent refresh, just replay.
 *
 *  Refresh
 *    - Single-flight per tab, and serialised ACROSS tabs with the Web Locks API:
 *      refresh tokens rotate (old one blacklisted), so two simultaneous refreshes
 *      with the same cookie would make one fail and log the user out.
 *    - Refresh rejected (401/403) -> session expired: tokens cleared and
 *      AuthContext redirects to /login. Network failures do NOT end the session.
 */
import axios from "axios";

import { tokenStore } from "./tokenStore";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const common = {
  baseURL: API_BASE_URL,
  timeout: 20_000,
  // Send the HttpOnly refresh cookie on auth calls (needed if the API is cross-origin).
  withCredentials: true,
  headers: {
    Accept: "application/json",
    // Anti-CSRF: the backend only honours the refresh cookie when this header is present.
    "X-Requested-With": "XMLHttpRequest",
  },
};

/** Main client used by the app. */
export const api = axios.create(common);

/** Bare client for /auth/refresh/ — no interceptors, so it can't recurse. */
export const authClient = axios.create(common);

const PUBLIC_AUTH_PATHS = ["/auth/login/", "/auth/register/", "/auth/refresh/", "/auth/logout/"];
const isPublicAuthPath = (url = "") => PUBLIC_AUTH_PATHS.some((p) => url.endsWith(p));

export class SessionExpiredError extends Error {
  constructor(cause) {
    super("Your session has expired. Please sign in again.");
    this.name = "SessionExpiredError";
    this.cause = cause;
  }
}

// ---------------------------------------------------------------------------
// Refresh (single-flight + cross-tab lock)
// ---------------------------------------------------------------------------
let refreshPromise = null;

function withCrossTabLock(fn) {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  return locks?.request ? locks.request("at-token-refresh", fn) : fn();
}

async function performRefresh() {
  try {
    const { data } = await withCrossTabLock(() => authClient.post("/auth/refresh/"));
    tokenStore.setAccess(data.access);
    return data.access;
  } catch (err) {
    const status = err.response?.status;
    if (status === 401 || status === 403) {
      tokenStore.expireSession();
      throw new SessionExpiredError(err);
    }
    throw err; // offline / 5xx: keep the session, let the caller surface the error
  }
}

/** Returns the new access token. Concurrent callers share one network call. */
export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export const isRefreshing = () => refreshPromise !== null;

// ---------------------------------------------------------------------------
// Request: queue behind refresh, refresh proactively, attach token.
// ---------------------------------------------------------------------------
api.interceptors.request.use(async (config) => {
  if (isPublicAuthPath(config.url)) return config;

  if (refreshPromise) {
    await refreshPromise; // queued until the in-flight refresh settles
  } else if (tokenStore.getAccess() && tokenStore.isAccessStale()) {
    await refreshAccessToken();
  }

  const token = tokenStore.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---------------------------------------------------------------------------
// Response: on 401, refresh once and replay.
// ---------------------------------------------------------------------------
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retried ||
      isPublicAuthPath(original.url)
    ) {
      return Promise.reject(error);
    }
    original._retried = true;

    const sentWith = original.headers?.Authorization?.replace(/^Bearer /, "");
    const current = tokenStore.getAccess();
    // Someone else already rotated the token while this request was in flight.
    const access = current && current !== sentWith ? current : await refreshAccessToken();

    original.headers.Authorization = `Bearer ${access}`;
    return api(original);
  },
);
