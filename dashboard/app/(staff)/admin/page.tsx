"use client";

import { FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STATUSES, type Analytics } from "@/lib/types";
import { useData } from "@/lib/use-data";

export default function Overview() {
  const { data, error } = useData<Analytics>("/admin/analytics");
  return (
    <>
      <PageTitle title="Overview" description="Counts only. Administrators cannot open reports, names, phone numbers, places or case codes." />
      <FormError text={error} />
      {!data && !error && <Skeleton className="h-64" />}
      {data && (
        <div className="grid gap-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-xl border bg-card p-6 lg:grid-cols-4">
            {([
              ["All cases", data.total],
              ["Received in the last 7 days", data.created_last_7_days],
              ["Received in the last 30 days", data.created_last_30_days],
              ["Active caseworkers", data.active_caseworkers],
              ["Emergency alerts", data.emergencies_total],
              ["Alerts nobody has answered", data.emergencies_unacknowledged],
            ] as const).map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className={`mt-1 text-3xl font-semibold tabular-nums ${label.startsWith("Alerts") && value > 0 ? "text-destructive" : ""}`}>{value}</dd>
              </div>
            ))}
          </dl>
          <Card>
            <CardHeader><CardTitle>Cases by status</CardTitle></CardHeader>
            <CardContent>
              <ul className="grid gap-3">
                {STATUSES.map((s) => (
                  <li key={s} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3 text-sm">
                    <span>{s}</span>
                    <span className="h-3 rounded-sm bg-muted">
                      <span className="block h-3 rounded-sm bg-primary" style={{ width: `${data.total ? (100 * data.by_status[s]) / data.total : 0}%` }} />
                    </span>
                    <span className="text-right tabular-nums">{data.by_status[s]}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card className="overflow-hidden pb-0">
            <CardHeader><CardTitle>Cases by organization</CardTitle></CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Organization</TableHead>
                  {STATUSES.map((s) => <TableHead key={s} className="text-right">{s}</TableHead>)}
                  <TableHead className="text-right">Unassigned</TableHead>
                  <TableHead className="pr-6 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.organizations.map((o) => (
                  <TableRow key={o.organization_id} className="tabular-nums">
                    <TableCell className="py-3 pl-6 font-medium">{o.organization_name}</TableCell>
                    {STATUSES.map((s) => <TableCell key={s} className="text-right">{o.by_status[s]}</TableCell>)}
                    <TableCell className="text-right">{o.unassigned}</TableCell>
                    <TableCell className="pr-6 text-right font-medium">{o.total}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}
    </>
  );
}
