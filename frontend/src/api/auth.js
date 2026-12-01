import { api } from "./client";

// Wrappers over /api/auth/*. The refresh token travels only as an HttpOnly cookie;
// responses contain { access, user } and never the refresh token itself.

/** @returns {Promise<{access: string, user: object}>} */
export const login = (email, password) => api.post("/auth/login/", { email, password }).then((r) => r.data);

/** @returns {Promise<{access: string, user: object}>} */
export const register = (payload) => api.post("/auth/register/", payload).then((r) => r.data);

/** Blacklists the refresh token and clears its cookie. Works even with an expired access token. */
export const logout = () => api.post("/auth/logout/");

export const fetchMe = () => api.get("/auth/me/").then((r) => r.data);

export const updateMe = (patch) => api.patch("/auth/me/", patch).then((r) => r.data);

// --- Admin -------------------------------------------------------------------
export const listUsers = (params) => api.get("/auth/users/", { params }).then((r) => r.data);

export const updateUser = (id, patch) => api.patch(`/auth/users/${id}/`, patch).then((r) => r.data);
