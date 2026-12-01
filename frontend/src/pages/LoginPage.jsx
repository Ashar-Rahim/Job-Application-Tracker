import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { parseApiError } from "@/api/errors";
import { useAuth } from "@/auth/useAuth";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

// Why the user landed here (set by <ProtectedRoute> / AuthContext).
const REASONS = {
  expired: { tone: "info", text: "Your session expired. Sign in again to pick up where you left off." },
  logout: { tone: "success", text: "You've been signed out." },
  unavailable: { tone: "danger", text: "We couldn't restore your session just now. Check your connection and try again." },
};

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const reason = REASONS[location.state?.reason];
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from?.pathname ?? "/", { replace: true });
    } catch (err) {
      const parsed = parseApiError(err);
      // SimpleJWT returns 401 + detail for bad credentials.
      setError(err.response?.status === 401 ? "Incorrect email or password." : parsed.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to keep your job search moving."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" state={location.state} className="font-medium text-primary hover:text-primary-hover">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error ? <Alert>{error}</Alert> : reason && <Alert tone={reason.tone}>{reason.text}</Alert>}
        <Field label="Email">
          {(p) => <Input {...p} type="email" autoComplete="email" autoFocus value={form.email} onChange={set("email")} required />}
        </Field>
        <Field label="Password">
          {(p) => (
            <Input {...p} type="password" autoComplete="current-password" value={form.password} onChange={set("password")} required />
          )}
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={!form.email || !form.password}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
