import { api } from "./client";

/** GET /api/analytics/summary/?from=&to=&interval=month|week (see backend README). */
export const getSummary = (params, { signal } = {}) =>
  api.get("/analytics/summary/", { params, signal }).then((r) => r.data);
