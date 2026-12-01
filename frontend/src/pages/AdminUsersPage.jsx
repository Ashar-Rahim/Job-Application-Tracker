import { Search, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { listUsers, updateUser } from "@/api/auth";
import { parseApiError } from "@/api/errors";
import { useAuth } from "@/auth/useAuth";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/Field";
import { Spinner } from "@/components/ui/Spinner";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";

const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));

/** Admin only (guarded by <RoleGuard roles={[ADMIN]}>). Promote reviewers, deactivate accounts. */
export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await listUsers({ search: query || undefined, role: roleFilter || undefined, page_size: 100 }));
      setError(null);
    } catch (err) {
      setError(parseApiError(err).message);
    }
  }, [query, roleFilter]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce typing
    return () => clearTimeout(t);
  }, [load]);

  async function patch(target, change) {
    setSavingId(target.id);
    setError(null);
    // Optimistic update; roll back on failure.
    const previous = data;
    setData((d) => ({ ...d, results: d.results.map((u) => (u.id === target.id ? { ...u, ...change } : u)) }));
    try {
      const saved = await updateUser(target.id, change);
      setData((d) => ({ ...d, results: d.results.map((u) => (u.id === saved.id ? saved : u)) }));
    } catch (err) {
      setData(previous);
      setError(parseApiError(err).message);
    } finally {
      setSavingId(null);
    }
  }

  const rows = data?.results ?? [];

  return (
    <>
      <PageHeader title="Users & roles" description="Promote reviewers, grant admin access, or deactivate accounts." />

      {error && <Alert className="mb-4">{error}</Alert>}

      <Card padded={false}>
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
            <Input
              aria-label="Search users"
              placeholder="Search name or email"
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filter by role"
            className="sm:w-44"
            options={ROLE_OPTIONS}
            placeholder="All roles"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          />
        </div>

        {!data ? (
          <div className="grid place-items-center py-16 text-ink-faint"><Spinner /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No users match" description="Try a different search or role filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left">
                  <th className="eyebrow px-6 py-2.5">User</th>
                  <th className="eyebrow px-6 py-2.5">Role</th>
                  <th className="eyebrow px-6 py-2.5">Status</th>
                  <th className="eyebrow px-6 py-2.5 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((u) => {
                  const isMe = u.id === me?.id;
                  const name = [u.first_name, u.last_name].filter(Boolean).join(" ");
                  return (
                    <tr key={u.id} className={u.is_active ? "" : "bg-canvas/60 text-ink-subtle"}>
                      <td className="px-6 py-3">
                        <div className="font-medium text-ink">
                          {name || u.email}
                          {isMe && <span className="ml-2 text-xs font-normal text-ink-subtle">(you)</span>}
                        </div>
                        {name && <div className="text-ink-subtle">{u.email}</div>}
                      </td>
                      <td className="px-6 py-3">
                        <Select
                          aria-label={`Role for ${u.email}`}
                          className="w-36"
                          options={ROLE_OPTIONS}
                          value={u.role}
                          disabled={isMe || savingId === u.id}
                          title={isMe ? "You can't change your own role" : undefined}
                          onChange={(e) => patch(u, { role: e.target.value })}
                        />
                      </td>
                      <td className="px-6 py-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 has-disabled:cursor-not-allowed">
                          <input
                            type="checkbox"
                            className="size-4 rounded accent-primary"
                            checked={u.is_active}
                            disabled={isMe || savingId === u.id}
                            onChange={(e) => patch(u, { is_active: e.target.checked })}
                          />
                          <span>{u.is_active ? "Active" : "Deactivated"}</span>
                        </label>
                      </td>
                      <td className="num px-6 py-3 text-right text-ink-muted">{formatDate(u.date_joined)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
