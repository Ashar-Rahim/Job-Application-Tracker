import { Download } from "lucide-react";
import { useState } from "react";

import { parseApiError } from "@/api/errors";
import { downloadResumePdf } from "@/api/resumes";
import { Button } from "@/components/ui/Button";

/**
 * Fetches /api/resumes/:id/pdf/ with the bearer token (via the API client) as a Blob
 * and triggers a browser download. `beforeDownload` lets the builder flush unsaved
 * edits first, so the PDF always matches what's on screen.
 */
export function DownloadPdfButton({ resumeId, pageSize = "A4", beforeDownload, onError, variant = "primary", size = "md" }) {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    setBusy(true);
    try {
      if (beforeDownload && (await beforeDownload()) === false) {
        onError?.("Fix the highlighted fields before downloading.");
        return;
      }
      await downloadResumePdf(resumeId, { size: pageSize });
    } catch (err) {
      onError?.(`Couldn't generate the PDF: ${parseApiError(err).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant={variant} size={size} onClick={onClick} loading={busy}>
      {!busy && <Download className="size-4" />}
      {busy ? "Preparing PDF…" : "Download PDF"}
    </Button>
  );
}
