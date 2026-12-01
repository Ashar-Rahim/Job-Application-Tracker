import { ClipboardCheck } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

/** Reviewer/admin only (guarded by <RoleGuard> in the router). */
export default function ReviewQueuePage() {
  return (
    <>
      <PageHeader title="Review queue" description="Resumes shared with you or assigned for review." />
      <Card padded={false}>
        <EmptyState
          icon={ClipboardCheck}
          title="Nothing to review"
          description="Resumes appear here when a member shares one for review or assigns it to you."
        />
      </Card>
    </>
  );
}
