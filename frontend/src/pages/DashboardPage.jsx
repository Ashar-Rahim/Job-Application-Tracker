import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BarChart3, Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { getSummary } from "@/api/analytics";
import { parseApiError } from "@/api/errors";
import { useAuth } from "@/auth/useAuth";
import { StatTile } from "@/components/charts/StatTile";
import { StatusFunnelChart } from "@/components/dashboard/StatusFunnelChart";
import { VelocityChart } from "@/components/dashboard/VelocityChart";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Spinner } from "@/components/ui/Spinner";
import { RANGES, useDashboardFilters } from "@/hooks/useDashboardFilters";
import { EMPTY, formatNumber, formatPercent } from "@/lib/format";

export default function DashboardPage() {
  const { user } = useAuth();
  const { range, interval, apiParams, setRange, setInterval } = useDashboardFilters();
  const summary = useQuery({
    queryKey: ["analytics", "summary", apiParams],
    queryFn: ({ signal }) => getSummary(apiParams, { signal }),
    placeholderData: keepPreviousData, // refetch keeps the frame: previous render, dimmed
  });

  const d = summary.data;
  const refetching = summary.isPlaceholderData;
  const greeting = user?.first_name ? `Good to see you, ${user.first_name}` : "Dashboard";
  const isEmpty = d && d.totals.applications === 0 && !range.days;

  return (
    <>
      <PageHeader title={greeting} description="Your pipeline at a glance." />

      {/* Filters: one row, above everything they scope. */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Select
          aria-label="Date range"
          className="w-44"
          options={RANGES.map(({ value, label }) => ({ value, label }))}
          value={range.value}
          onChange={(e) => setRange(e.target.value)}
        />
        <SegmentedControl
          label="Group by"
          options={[
            { value: "week", label: "Weekly" },
            { value: "month", label: "Monthly" },
          ]}
          value={interval}
          onChange={setInterval}
        />
        {summary.isFetching && <span className="text-xs text-ink-faint" aria-live="polite">Updating…</span>}
      </div>

      {summary.isPending ? (
        <div className="grid place-items-center py-24 text-ink-faint"><Spinner /></div>
      ) : summary.isError ? (
        <Alert>{parseApiError(summary.error).message}</Alert>
      ) : isEmpty ? (
        <Card>
          <EmptyState
            icon={BarChart3}
            title="No activity yet"
            description="Add a few applications and your pipeline, velocity and conversion rates will appear here."
            action={
              <Button as={Link} to="/applications?new=1">
                <Plus className="size-4" /> Add an application
              </Button>
            }
          />
        </Card>
      ) : (
        <div className={refetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Applications"
              value={formatNumber(d.totals.applications)}
              hint={`${formatNumber(d.conversion.counts.applied)} submitted${range.days ? ` · ${range.label.toLowerCase()}` : ""}`}
              to="/applications"
            />
            <StatTile
              label="Interview rate"
              value={formatPercent(d.conversion.interview_rate)}
              hint={
                d.conversion.counts.applied
                  ? `${formatNumber(d.conversion.counts.interviewed)} of ${formatNumber(d.conversion.counts.applied)} applied`
                  : "No submitted applications"
              }
            />
            <StatTile
              label="Active pipeline"
              value={formatNumber(d.totals.active)}
              hint={`${formatNumber(d.totals.upcoming_interviews)} upcoming interview${d.totals.upcoming_interviews === 1 ? "" : "s"}`}
              to="/applications?status=APPLIED&status=INTERVIEW"
            />
            <StatTile
              label="Latest resume score"
              value={d.resumes.latest ? `${d.resumes.latest.overall_score}` : EMPTY}
              hint={d.resumes.latest ? d.resumes.latest.title : "No resumes scored yet"}
              to={d.resumes.latest ? `/resumes/${d.resumes.latest.id}` : "/resumes"}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
            <VelocityChart timeline={d.timeline_series} dimmed={refetching} className="xl:col-span-3" />
            <div className="xl:col-span-2">
              <StatusFunnelChart breakdown={d.status_breakdown} dimmed={refetching} />
            </div>
          </div>

          <p className="mt-4 text-xs text-ink-faint">
            Response rate {formatPercent(d.conversion.response_rate)} · offer rate {formatPercent(d.conversion.offer_rate)} ·
            interview → offer {formatPercent(d.conversion.interview_to_offer_rate)}
          </p>
        </div>
      )}
    </>
  );
}
