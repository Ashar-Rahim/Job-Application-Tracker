import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6">
      <div className="text-center">
        <p className="num text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-ink-subtle">The page you're looking for doesn't exist or has moved.</p>
        <Button as={Link} to="/" variant="secondary" className="mt-6">
          Go home
        </Button>
      </div>
    </div>
  );
}
