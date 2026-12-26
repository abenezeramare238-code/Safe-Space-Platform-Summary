"use client";

import { FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUSES, type Analytics } from "@/lib/types";
import { useData } from "@/lib/use-data";
import { cn } from "@/lib/utils";

const NONE = "No data yet";
const minutes = (v: number | null) => (v === null ? NONE : `${v} min`);
const hours = (v: number | null) => (v === null ? NONE : `${v} h`);
const percent = (v: number | null) => (v === null ? NONE : `${v}%`);

/** The third value marks a number that should be zero. */
function Numbers({ items }: { items: [string, number | string, boolean?][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-2xl border bg-card p-6 lg:grid-cols-4">
      {items.map(([label, value, bad]) => (
        <div key={label} className="flex flex-col justify-between">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className={cn("mt-1 font-semibold tabular-nums", value === NONE ? "text-base text-muted-foreground" : "text-3xl", bad && value !== 0 && (label.startsWith("Alerts") ? "w-fit rounded-lg bg-destructive px-2.5 text-white" : "w-fit rounded-lg bg-accent px-2.5 text-accent-foreground"))}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Overview() {
  const { data, error } = useData<Analytics>("/admin/analytics");
  return (
    <>
      <PageTitle title="Overview" description="Counts only. Administrators cannot open reports, names, phone numbers, places or case codes." />
      <FormError text={error} />
      {!data && !error && <Skeleton className="h-64" />}
      {data && (
        <div className="grid gap-6">
          <Numbers items={[
            ["All cases", data.total],
            ["Received in the last 7 days", data.created_last_7_days],
            ["Received in the last 30 days", data.created_last_30_days],
            ["Active caseworkers", data.active_caseworkers],
            ["Emergency alerts", data.emergencies_total],
            ["Alerts nobody has answered", data.emergencies_unacknowledged, true],
            ["Cases with no caseworker", data.unassigned, true],
            ["New cases waiting too long", data.waiting_too_long, true],
          ]} />
          <section>
            <h2 className="text-lg font-semibold tracking-tight">Success measures</h2>
            <p className="mt-1 mb-3 text-sm text-muted-foreground">
              The last 30 days. The first and third are medians: half of the cases were faster.
            </p>
            <Numbers items={[
              ["Time to answer an emergency", minutes(data.median_emergency_response_minutes)],
              ["Emergencies answered within 5 minutes", percent(data.emergencies_answered_in_5_minutes_percent)],
              ["Time until a caseworker acts on a report", hours(data.median_first_action_hours)],
              ["Cases referred or closed", percent(data.closed_or_referred_percent)],
            ]} />
          </section>
          <Card>
            <CardHeader><CardTitle>Cases by status</CardTitle></CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {STATUSES.map((s) => (
                  <li key={s} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3 text-sm">
                    <span>{s}</span>
                    <span className="h-3 rounded-full bg-muted">
                      <span className="block h-3 rounded-full bg-primary" style={{ width: `${data.total ? (100 * data.by_status[s]) / data.total : 0}%` }} />
                    </span>
                    <span className="text-right tabular-nums">{data.by_status[s]}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
