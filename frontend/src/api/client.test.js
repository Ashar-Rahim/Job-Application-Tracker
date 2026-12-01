import { AxiosError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, authClient, refreshAccessToken, SessionExpiredError } from "./client";
import { decodeExp, tokenStore } from "./tokenStore";

// ---------------------------------------------------------------------------
// Fake server: one valid access token at a time; refresh rotates it.
// ---------------------------------------------------------------------------
let seq = 0;
function jwt(expInSeconds) {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${b64({ alg: "HS256" })}.${b64({ exp: Math.floor(Date.now() / 1000) + expInSeconds, jti: ++seq })}.sig`;
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function respond(config, status, data) {
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 200 && status < 300) return response;
  throw new AxiosError(`HTTP ${status}`, "ERR_BAD_RESPONSE", config, null, response);
}

let server;

beforeEach(() => {
  localStorage.clear();
  tokenStore.clear();
  server = {
    valid: null, // the access token the API currently accepts
    refreshMode: "ok", // "ok" | "reject" | "network"
    refreshDelay: 20,
    refreshCalls: 0,
    seen: [], // { url, token, status }
  };

  api.defaults.adapter = async (config) => {
    const token = config.headers.Authorization?.replace(/^Bearer /, "") ?? null;
    if (config.url.startsWith("/auth/login/")) {
      server.seen.push({ url: config.url, token, status: 401 });
      return respond(config, 401, { detail: "bad credentials" });
    }
    const ok = token !== null && token === server.valid;
    server.seen.push({ url: config.url, token, status: ok ? 200 : 401 });
    return ok ? respond(config, 200, { url: config.url }) : respond(config, 401, { detail: "token not valid" });
  };

  authClient.defaults.adapter = async (config) => {
    server.refreshCalls += 1;
    await tick(server.refreshDelay);
    if (server.refreshMode === "network") throw new AxiosError("Network Error", "ERR_NETWORK", config);
    if (server.refreshMode === "reject") return respond(config, 401, { detail: "Token is blacklisted" });
    server.valid = jwt(900);
    return respond(config, 200, { access: server.valid });
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Signed-in state whose access token the server has stopped accepting. */
function signInWithRevokedToken() {
  tokenStore.setAccess(jwt(900));
  server.valid = "something-else";
}

describe("tokenStore", () => {
  it("decodes exp and flags near-expiry tokens as stale", () => {
    const t = jwt(600);
    expect(decodeExp(t)).toBeGreaterThan(Date.now());
    tokenStore.setAccess(t);
    expect(tokenStore.isAccessStale()).toBe(false);
    tokenStore.setAccess(jwt(10)); // inside the 30s skew
    expect(tokenStore.isAccessStale()).toBe(true);
  });

  it("sets the session hint on sign-in and clears it on clear()", () => {
    tokenStore.setAccess(jwt(600));
    expect(tokenStore.hasSessionHint()).toBe(true);
    tokenStore.clear();
    expect(tokenStore.hasSessionHint()).toBe(false);
  });
});

describe("401 handling", () => {
  it("refreshes ONCE for concurrent 401s and replays every request with the new token", async () => {
    signInWithRevokedToken();
    const results = await Promise.all([api.get("/a/"), api.get("/b/"), api.get("/c/")]);

    expect(results.map((r) => r.data.url)).toEqual(["/a/", "/b/", "/c/"]);
    expect(server.refreshCalls).toBe(1);
    const retried = server.seen.filter((s) => s.status === 200);
    expect(retried).toHaveLength(3);
    expect(retried.every((s) => s.token === server.valid)).toBe(true);
  });

  it("queues requests made while a refresh is in flight (never sends the stale token)", async () => {
    tokenStore.setAccess(jwt(900));
    const stale = tokenStore.getAccess();
    server.refreshDelay = 50;

    const pending = refreshAccessToken(); // refresh already running
    await tick(5);
    const res = await api.get("/queued/");
    await pending;

    expect(res.status).toBe(200);
    expect(server.refreshCalls).toBe(1);
    expect(server.seen).toEqual([{ url: "/queued/", token: server.valid, status: 200 }]);
    expect(server.seen.some((s) => s.token === stale)).toBe(false);
  });

  it("refreshes proactively when the access token is about to expire (no 401 round-trip)", async () => {
    tokenStore.setAccess(jwt(5));
    server.valid = tokenStore.getAccess();

    await api.get("/proactive/");

    expect(server.refreshCalls).toBe(1);
    expect(server.seen.filter((s) => s.status === 401)).toHaveLength(0);
  });

  it("replays without a second refresh when a slow 401 arrives after the token was already rotated", async () => {
    signInWithRevokedToken();
    const fastAdapter = api.defaults.adapter;
    // "/slow/" is judged by the server only after 100ms — by then "/fast/" has refreshed.
    api.defaults.adapter = async (config) => {
      if (config.url === "/slow/") await tick(100);
      return fastAdapter(config);
    };

    const [slow, fast] = await Promise.all([api.get("/slow/"), api.get("/fast/")]);

    expect([slow.status, fast.status]).toEqual([200, 200]);
    expect(server.refreshCalls).toBe(1);
    const slowAttempts = server.seen.filter((s) => s.url === "/slow/");
    expect(slowAttempts.map((s) => s.status)).toEqual([401, 200]);
  });

  it("does not loop: a replayed request that 401s again is rejected", async () => {
    signInWithRevokedToken();
    // Server keeps rejecting even fresh tokens.
    authClient.defaults.adapter = async (config) => {
      server.refreshCalls += 1;
      return respond(config, 200, { access: jwt(900) }); // issues a token the API won't accept
    };
    await expect(api.get("/x/")).rejects.toMatchObject({ response: { status: 401 } });
    expect(server.refreshCalls).toBe(1);
  });

  it("never refreshes for auth endpoints (e.g. wrong password on login)", async () => {
    await expect(api.post("/auth/login/", {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(server.refreshCalls).toBe(0);
  });
});

describe("refresh failure", () => {
  it("rejected refresh ends the session once and rejects all waiting requests", async () => {
    signInWithRevokedToken();
    server.refreshMode = "reject";
    const onExpired = vi.fn();
    const off = tokenStore.onSessionExpired(onExpired);

    const results = await Promise.allSettled([api.get("/a/"), api.get("/b/")]);

    off();
    expect(results.every((r) => r.status === "rejected" && r.reason instanceof SessionExpiredError)).toBe(true);
    expect(server.refreshCalls).toBe(1);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(tokenStore.getAccess()).toBeNull();
    expect(tokenStore.hasSessionHint()).toBe(false);
  });

  it("network failure during refresh keeps the session (transient)", async () => {
    signInWithRevokedToken();
    server.refreshMode = "network";
    const onExpired = vi.fn();
    const off = tokenStore.onSessionExpired(onExpired);

    await expect(api.get("/a/")).rejects.toMatchObject({ code: "ERR_NETWORK" });

    off();
    expect(onExpired).not.toHaveBeenCalled();
    expect(tokenStore.hasSessionHint()).toBe(true);
  });
});

describe("cross-tab coordination", () => {
  it("serialises refresh through the Web Locks API when available", async () => {
    const request = vi.fn((_name, fn) => fn());
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });

    await refreshAccessToken();

    expect(request).toHaveBeenCalledWith("at-token-refresh", expect.any(Function));
    expect(server.refreshCalls).toBe(1);
  });
});
