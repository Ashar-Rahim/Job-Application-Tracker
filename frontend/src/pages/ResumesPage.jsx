import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { parseApiError } from "@/api/errors";
import { createResume, deleteResume, listResumes } from "@/api/resumes";
import { useAuth } from "@/auth/useAuth";
import { PageHeader } from "@/components/layout/PageHeader";
import { Meter } from "@/components/resume/ScoreCard";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/StatusPill";
import { labelFor, RESUME_TEMPLATES } from "@/lib/constants";
import { formatRelative } from "@/lib/format";
import { scoreTone } from "@/lib/score";

export default function ResumesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const list = useQuery({
    queryKey: ["resumes", "list", "mine"],
    queryFn: ({ signal }) => listResumes({ mine: true, page_size: 100 }, { signal }),
  });

  // New resumes start from the profile so the header isn't blank.
  const create = useMutation({
    mutationFn: () =>
      createResume({
        title: user?.target_role ? `${user.target_role} resume` : "Untitled resume",
        template_key: "ATS_CLEAN",
        target_role: user?.target_role ?? "",
        full_name: [user?.first_name, user?.last_name].filter(Boolean).join(" "),
        email: user?.email ?? "",
        location: user?.location ?? "",
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["resumes", "list"] });
      navigate(`/resumes/${r.id}`);
    },
    onError: (err) => setError(parseApiError(err).message),
  });

  const remove = useMutation({
    mutationFn: (id) => deleteResume(id),
    onSuccess: () => {
      setToDelete(null);
      qc.invalidateQueries({ queryKey: ["resumes", "list"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
    },
    onError: (err) => setError(parseApiError(err).message),
  });

  const rows = list.data?.results ?? [];

  return (
    <>
      <PageHeader
        title="Resumes"
        description="Build structured resumes, see your score live, and export clean PDFs."
        actions={
          <Button onClick={() => create.mutate()} loading={create.isPending}>
            <Plus className="size-4" /> New resume
          </Button>
        }
      />
      {error && <Alert className="mb-4">{error}</Alert>}

      {list.isPending ? (
        <div className="grid place-items-center py-24 text-ink-faint"><Spinner /></div>
      ) : list.isError ? (
        <Alert>{parseApiError(list.error).message}</Alert>
      ) : rows.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={FileText}
            title="No resumes yet"
            description="Create one to get an instant score with actionable feedback as you write."
            action={
              <Button onClick={() => create.mutate()} loading={create.isPending}>
                <Plus className="size-4" /> Create your first resume
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => {
            const tone = scoreTone(r.overall_score);
            return (
              <li key={r.id}>
                <Card padded={false} className="group relative flex h-full flex-col transition-colors hover:border-line-strong">
                  <Link to={`/resumes/${r.id}`} className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold text-ink">{r.title}</h2>
                        <p className="truncate text-sm text-ink-subtle">{r.target_role || "No target role"}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl leading-none font-semibold text-ink">{r.overall_score ?? "—"}</div>
                        <div className={`mt-1 text-xs font-medium ${tone.text}`}>{tone.label}</div>
                      </div>
                    </div>
                    <Meter value={r.overall_score} className="mt-4" />
                    <div className="mt-4 flex items-center gap-2 text-xs text-ink-subtle">
                      <Badge>{labelFor(RESUME_TEMPLATES, r.template_key)}</Badge>
                      {r.is_shared_for_review && <Badge tone="primary">Shared for review</Badge>}
                      <span className="num ml-auto">Edited {formatRelative(r.updated_at)}</span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setToDelete(r)}
                    className="absolute right-3 bottom-12 rounded-md p-1.5 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 hover:bg-danger-soft hover:text-danger focus-visible:opacity-100"
                    aria-label={`Delete ${r.title}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this resume?"
        description={toDelete ? `“${toDelete.title}” and its rating history will be removed.` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(toDelete.id)}>Delete</Button>
          </>
        }
      />
    </>
  );
}
