/**
 * Client-side token state.
 *
 * - Access token: memory only. Lost on reload by design; restored via /auth/refresh/.
 * - Refresh token: NOT handled here. The backend sets it as an HttpOnly, SameSite
 *   cookie scoped to /api/auth/, so page JavaScript (and any XSS) can't read it.
 * - Session hint: a non-secret localStorage flag ("a session probably exists").
 *   It lets boot skip a pointless refresh call for signed-out visitors, and lets
 *   tabs follow each other's login/logout via the `storage` event.
 */
const SESSION_HINT_KEY = "at.session";
const EXPIRY_SKEW_MS = 30_000; // refresh this long before the access token actually expires

let accessToken = null;
let accessExpiresAt = 0;
const expiredListeners = new Set();

/** Read `exp` from a JWT without verifying it (the server verifies). */
export function decodeExp(jwt) {
  try {
    const payload = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), "=")));
    return typeof exp === "number" ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export const tokenStore = {
  SESSION_HINT_KEY,

  getAccess: () => accessToken,

  setAccess(token) {
    accessToken = token || null;
    accessExpiresAt = token ? decodeExp(token) : 0;
    if (token) localStorage.setItem(SESSION_HINT_KEY, "1");
  },

  /** True when there's no usable token or it expires within the skew window. */
  isAccessStale(now = Date.now()) {
    return !accessToken || (accessExpiresAt > 0 && accessExpiresAt - now < EXPIRY_SKEW_MS);
  },

  hasSessionHint: () => localStorage.getItem(SESSION_HINT_KEY) === "1",

  clear() {
    accessToken = null;
    accessExpiresAt = 0;
    localStorage.removeItem(SESSION_HINT_KEY);
  },

  /** Fired once when the session ends involuntarily (refresh rejected). */
  onSessionExpired(fn) {
    expiredListeners.add(fn);
    return () => expiredListeners.delete(fn);
  },

  expireSession() {
    const hadSession = accessToken !== null || this.hasSessionHint();
    this.clear();
    if (hadSession) expiredListeners.forEach((fn) => fn());
  },
};
