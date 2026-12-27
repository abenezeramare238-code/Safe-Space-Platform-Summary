"use client";

import {
  BriefcaseIcon, CalendarDotsIcon, ChartBarIcon, ChartPieSliceIcon, CheckCircleIcon, ClockIcon, FileTextIcon,
  DownloadSimpleIcon, TrendUpIcon, UsersIcon, WarningIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { IconTitle } from "@/components/case-bits";
import { CaseworkersChart, ReportsChart } from "@/components/charts";
import { FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import { StatCard } from "@/components/stat-card";
import { TopActions, type Notice } from "@/components/top-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { download, errorText } from "@/lib/api";
import { STATUSES, type Analytics } from "@/lib/types";
import { useData } from "@/lib/use-data";
import { cn } from "@/lib/utils";

const NONE = "No data yet";
const unit = (value: number | null, name: string) => (value === null ? NONE : `${value}${name}`);

function Measures({ data, days, setDays }: { data: Analytics; days: string; setDays: (days: string) => void }) {
  const items = [
    ["Time to answer an emergency", unit(data.median_emergency_response_minutes, " min")],
    ["Emergencies answered within 5 minutes", unit(data.emergencies_answered_in_5_minutes_percent, "%")],
    ["Time until a caseworker acts on a report", unit(data.median_first_action_hours, " h")],
    ["Cases referred or closed", unit(data.closed_or_referred_percent, "%")],
  ];
  return (
    <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--panel)] p-6 shadow-[0_4px_18px_var(--shade)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <TrendUpIcon weight="bold" className="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <h2 className="font-semibold">Success measures</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">The first and third are medians: half of the cases were faster.</p>
          </div>
        </div>
        <NativeSelect aria-label="Period" className="h-10 rounded-full border-transparent font-semibold text-primary" value={days} onChange={(e) => setDays(e.target.value)}>
          {["7", "30", "90"].map((d) => <NativeSelectOption key={d} value={d}>Last {d} days</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <dl className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-0">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col justify-between gap-1.5 xl:border-l xl:border-[var(--line-soft)] xl:px-6 xl:first:border-0 xl:first:pl-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className={cn("font-bold tabular-nums", value === NONE ? "text-lg leading-8 font-semibold" : "text-2xl")}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Overview() {
  const [days, setDays] = useState("30");
  const { data: fresh, error } = useData<Analytics>(`/admin/analytics?days=${days}`);
  // Keep the page still while another period loads.
  const [last, setLast] = useState<Analytics>();
  if (fresh && fresh !== last) setLast(fresh);
  const data = fresh ?? last;
  const [saving, setSaving] = useState(false);
  async function savePdf() {
    setSaving(true);
    try { await download(`/admin/analytics/report.pdf?days=${days}`, `overview-${new Date().toISOString().slice(0, 10)}.pdf`); } catch (e) { toast.error(errorText(e)); }
    setSaving(false);
  }
  const notices: Notice[] = data ? [
    ...(data.emergencies_unacknowledged ? [{ text: `Emergency alerts nobody has answered: ${data.emergencies_unacknowledged}`, href: "/admin/partners", emergency: true }] : []),
    ...(data.unassigned ? [{ text: `Cases with no caseworker: ${data.unassigned}`, href: "/admin/partners" }] : []),
    ...(data.waiting_too_long ? [{ text: `New cases waiting too long: ${data.waiting_too_long}`, href: "/admin/partners" }] : []),
  ] : [];
  return (
    <>
      <PageTitle icon={ChartBarIcon} title="Overview" description="Counts only. Administrators cannot open reports, names, phone numbers, places or case codes.">
        <Button variant="outline" className="rounded-full" disabled={saving || !data} onClick={savePdf}><DownloadSimpleIcon /> {saving ? "Preparing" : "Download PDF"}</Button>
        <TopActions notices={notices} />
      </PageTitle>
      <FormError text={error} />
      {!data && !error && <Skeleton className="h-64" />}
      {data && (
        <div className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={FileTextIcon} value={data.total} label="All cases" />
            <StatCard icon={CalendarDotsIcon} value={data.created_last_7_days} label="Received in the last 7 days" />
            <StatCard icon={CalendarDotsIcon} value={data.created_last_30_days} label="Received in the last 30 days" />
            <StatCard icon={UsersIcon} value={data.active_caseworkers} label="Active caseworkers" />
            <StatCard icon={WarningIcon} value={data.emergencies_total} label="Emergency alerts" />
            <StatCard icon={data.emergencies_unacknowledged ? WarningIcon : CheckCircleIcon}
              value={data.emergencies_unacknowledged} label="Alerts nobody has answered" attention={data.emergencies_unacknowledged > 0} emergency />
            <StatCard icon={BriefcaseIcon} value={data.unassigned} label="Cases with no caseworker" attention={data.unassigned > 0} />
            <StatCard icon={ClockIcon} value={data.waiting_too_long} label="New cases waiting too long" attention={data.waiting_too_long > 0} />
          </div>
          <Measures data={data} days={days} setDays={setDays} />
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><IconTitle icon={ChartBarIcon}>Reports received, last {data.timeline.length === 13 ? 90 : data.timeline.length} days</IconTitle></CardHeader>
              <CardContent><ReportsChart data={data.timeline} weekly={data.timeline.length === 13} /></CardContent>
            </Card>
            <Card>
              <CardHeader><IconTitle icon={UsersIcon}>Cases per caseworker</IconTitle></CardHeader>
              <CardContent><CaseworkersChart data={data.caseworkers} /></CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><IconTitle icon={ChartPieSliceIcon}>Cases by status</IconTitle></CardHeader>
            <CardContent>
              <ul className="grid gap-3.5">
                {STATUSES.map((s) => (
                  <li key={s} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-4 text-sm">
                    <span>{s}</span>
                    <span className="h-3 overflow-hidden rounded-full bg-[var(--track)]">
                      <span className="block h-3 rounded-full bg-primary" style={{ width: `${data.total ? (100 * data.by_status[s]) / data.total : 0}%` }} />
                    </span>
                    <span className="text-right font-bold tabular-nums">{data.by_status[s]}</span>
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
