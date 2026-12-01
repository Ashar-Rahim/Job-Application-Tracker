/**
 * Normalise DRF error payloads into { message, fieldErrors }.
 *
 * DRF shapes handled:
 *   {"detail": "..."}                                   -> message
 *   {"non_field_errors": ["..."]}                       -> message
 *   {"email": ["..."], "password": ["...", "..."]}      -> fieldErrors
 *   {"experience": {"0": {"company": ["..."]}}}         -> fieldErrors["experience.0.company"]
 */
export function parseApiError(error, fallback = "Something went wrong. Please try again.") {
  if (!error?.response) {
    return {
      message: error?.code === "ECONNABORTED" ? "The request timed out." : "Can't reach the server. Check your connection.",
      fieldErrors: {},
    };
  }

  const { status, data } = error.response;
  const fieldErrors = {};
  let message = null;

  const walk = (value, path) => {
    if (Array.isArray(value)) {
      if (value.every((v) => typeof v === "string")) {
        fieldErrors[path] = value.join(" ");
      } else {
        value.forEach((v, i) => walk(v, `${path}.${i}`));
      }
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([k, v]) => walk(v, path ? `${path}.${k}` : k));
    } else if (typeof value === "string") {
      fieldErrors[path] = value;
    }
  };

  if (data && typeof data === "object") {
    const { detail, non_field_errors: nonField, ...rest } = data;
    message = detail || (Array.isArray(nonField) ? nonField.join(" ") : null);
    walk(rest, "");
  }

  if (!message) {
    if (status === 429) message = "Too many attempts. Please wait a minute and try again.";
    else if (status === 403) message = "You don't have permission to do that.";
    else if (status === 404) message = "Not found.";
    else if (Object.keys(fieldErrors).length) message = "Please fix the highlighted fields.";
    else message = fallback;
  }
  return { message, fieldErrors };
}
