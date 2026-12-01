import { api } from "./client";

// /api/jobs/* — see backend README "Jobs API".

/** @param {URLSearchParams|object} params search, status[], work_mode[], ordering, page, page_size, … */
export const listApplications = (params, { signal } = {}) =>
  api.get("/jobs/applications/", { params, signal }).then((r) => r.data);

export const getApplication = (id, { signal } = {}) =>
  api.get(`/jobs/applications/${id}/`, { signal }).then((r) => r.data);

export const createApplication = (data) => api.post("/jobs/applications/", data).then((r) => r.data);

export const updateApplication = (id, patch) => api.patch(`/jobs/applications/${id}/`, patch).then((r) => r.data);

export const deleteApplication = (id) => api.delete(`/jobs/applications/${id}/`);

export const createInterview = (data) => api.post("/jobs/interviews/", data).then((r) => r.data);

export const updateInterview = (id, patch) => api.patch(`/jobs/interviews/${id}/`, patch).then((r) => r.data);

export const deleteInterview = (id) => api.delete(`/jobs/interviews/${id}/`);
