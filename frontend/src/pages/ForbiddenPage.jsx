import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export default function ForbiddenPage() {
  return (
    <Card padded={false}>
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        description="It's limited to reviewers and admins. If you think this is a mistake, contact an admin."
        action={
          <Button as={Link} to="/" variant="secondary">
            Back to dashboard
          </Button>
        }
      />
    </Card>
  );
}
