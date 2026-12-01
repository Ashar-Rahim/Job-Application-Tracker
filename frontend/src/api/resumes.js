import { api } from "./client";

// /api/resumes/* — see backend README "Resumes API".

export const listResumes = (params, { signal } = {}) => api.get("/resumes/", { params, signal }).then((r) => r.data);

export const getResume = (id, { signal } = {}) => api.get(`/resumes/${id}/`, { signal }).then((r) => r.data);

export const createResume = (data) => api.post("/resumes/", data).then((r) => r.data);

export const updateResume = (id, patch, { signal } = {}) =>
  api.patch(`/resumes/${id}/`, patch, { signal }).then((r) => r.data);

export const deleteResume = (id) => api.delete(`/resumes/${id}/`);

/** Render + score an unsaved draft: { html, score }. */
export const previewResume = (id, draft, { size = "A4", signal } = {}) =>
  api.post(`/resumes/${id}/preview/`, draft, { params: { size }, signal }).then((r) => r.data);

/** Snapshot the current score into the review history. */
export const rateResume = (id) => api.post(`/resumes/${id}/rate/`).then((r) => r.data);

export const listReviews = (id, { signal } = {}) =>
  api.get(`/resumes/${id}/reviews/`, { params: { page_size: 50 }, signal }).then((r) => r.data);

/** Filename from `Content-Disposition: attachment; filename="x.pdf"` (RFC 5987 form too). */
export function filenameFromDisposition(header, fallback) {
  if (!header) return fallback;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* fall through */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : fallback;
}

/**
 * GET /resumes/:id/pdf/ through the authenticated client (Bearer token + refresh
 * interceptor), as a Blob, then trigger a browser download.
 */
export async function downloadResumePdf(id, { size = "A4" } = {}) {
  let response;
  try {
    response = await api.get(`/resumes/${id}/pdf/`, {
      params: { size },
      responseType: "blob",
      headers: { Accept: "application/pdf" },
      timeout: 60_000, // server-side rendering can take a few seconds
    });
  } catch (err) {
    // Error bodies arrive as Blobs too — decode so parseApiError sees the JSON.
    const data = err.response?.data;
    if (data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await data.text());
      } catch {
        /* leave as-is */
      }
    }
    throw err;
  }

  const filename = filenameFromDisposition(response.headers["content-disposition"], `resume-${id}.pdf`);
  const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return filename;
}
