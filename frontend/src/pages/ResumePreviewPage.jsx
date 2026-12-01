import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { parseApiError } from "@/api/errors";
import { getResume, previewResume } from "@/api/resumes";
import { PageHeader } from "@/components/layout/PageHeader";
import { DownloadPdfButton } from "@/components/resume/DownloadPdfButton";
import { PreviewFrame } from "@/components/resume/PreviewFrame";
import { ScoreCard } from "@/components/resume/ScoreCard";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/Spinner";
import { PAGE_SIZE_OPTIONS } from "@/lib/pageSize";

/** Read-only, full-size preview of the saved resume with its score and reviewer feedback. */
export default function ResumePreviewPage() {
  const { id } = useParams();
  const [pageSize, setPageSize] = useState("A4");
  const [notice, setNotice] = useState(null);
  const resume = useQuery({ queryKey: ["resumes", "detail", String(id)], queryFn: ({ signal }) => getResume(id, { signal }) });
  const rendered = useQuery({
    queryKey: ["resumes", "render", String(id), pageSize, resume.data?.updated_at],
    queryFn: ({ signal }) => previewResume(id, {}, { size: pageSize, signal }), // empty draft = saved state
    enabled: !!resume.data,
  });

  if (resume.isPending) return <div className="grid place-items-center py-32 text-ink-faint"><Spinner /></div>;
  if (resume.isError) return <Alert>{parseApiError(resume.error).message}</Alert>;

  return (
    <>
      <PageHeader
        title={resume.data.title}
        description="Exactly what the PDF will contain."
        actions={
          <>
            <Button as={Link} to={`/resumes/${id}`} variant="secondary">
              <ArrowLeft className="size-4" /> Back to editor
            </Button>
            <Select aria-label="Page size" className="w-32" options={PAGE_SIZE_OPTIONS} value={pageSize} onChange={(e) => setPageSize(e.target.value)} />
            <DownloadPdfButton resumeId={id} pageSize={pageSize} onError={setNotice} />
          </>
        }
      />
      {notice && <Alert className="mb-4">{notice}</Alert>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <PreviewFrame html={rendered.data?.html ?? null} pageSize={pageSize} busy={rendered.isFetching} />
        <Card className="self-start">
          <h2 className="mb-5 text-[0.9375rem] font-semibold">Rating</h2>
          <ScoreCard resumeId={id} score={rendered.data?.score ?? resume.data.rating_breakdown} />
        </Card>
      </div>
    </>
  );
}
