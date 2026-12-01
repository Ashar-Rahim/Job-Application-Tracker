import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { parseApiError } from "@/api/errors";
import { useAuth } from "@/auth/useAuth";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { EXPERIENCE_LEVELS } from "@/lib/constants";

const INITIAL = {
  first_name: "",
  last_name: "",
  email: "",
  password: "",
  target_role: "",
  experience_level: "",
  location: "",
};

export default function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setErrors({});
    setMessage(null);
    setSubmitting(true);
    try {
      await register({ ...form, email: form.email.trim() });
      navigate(location.state?.from?.pathname ?? "/", { replace: true });
    } catch (err) {
      const { message: msg, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setMessage(msg);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Track applications, build resumes and see what's working."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" state={location.state} className="font-medium text-primary hover:text-primary-hover">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {message && <Alert>{message}</Alert>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="First name" error={errors.first_name}>
            {(p) => <Input {...p} autoComplete="given-name" value={form.first_name} onChange={set("first_name")} />}
          </Field>
          <Field label="Last name" error={errors.last_name}>
            {(p) => <Input {...p} autoComplete="family-name" value={form.last_name} onChange={set("last_name")} />}
          </Field>
        </div>

        <Field label="Email" required error={errors.email}>
          {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
        </Field>

        <Field label="Password" required error={errors.password} hint="At least 8 characters; avoid common passwords.">
          {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} />}
        </Field>

        <div className="border-t border-line pt-5">
          <p className="eyebrow mb-4">Your search · optional</p>
          <div className="space-y-4">
            <Field label="Target role" error={errors.target_role} hint="Used to check resume keywords.">
              {(p) => (
                <Input {...p} placeholder="e.g. Backend Engineer" value={form.target_role} onChange={set("target_role")} />
              )}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Experience" error={errors.experience_level}>
                {(p) => (
                  <Select
                    {...p}
                    options={EXPERIENCE_LEVELS}
                    placeholder="Select…"
                    value={form.experience_level}
                    onChange={set("experience_level")}
                  />
                )}
              </Field>
              <Field label="Location" error={errors.location}>
                {(p) => <Input {...p} placeholder="City or Remote" value={form.location} onChange={set("location")} />}
              </Field>
            </div>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={submitting}
          disabled={!form.email || !form.password}
        >
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
