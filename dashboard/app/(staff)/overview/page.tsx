"use client";

import { ChartBarIcon, FolderOpenIcon, FolderUserIcon, FoldersIcon, SparkleIcon, WarningIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { EmergencyBadge, IconTitle, MistakeBadge, StatusBadge, WaitingBadge } from "@/components/case-bits";
import { FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import { StatCard } from "@/components/stat-card";
import { TopActions } from "@/components/top-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAlerts } from "@/lib/alerts";
import { ago } from "@/lib/time";
import type { CaseRow } from "@/lib/types";
import { useData } from "@/lib/use-data";

/** A caseworker's day: what is new, and what is still open. */
export default function CaseworkerOverview() {
  const { version, summary, emergencies } = useAlerts();
  const { data, error } = useData<CaseRow[]>("/partner/cases?view=mine", version);
  const open = data?.filter((c) => c.status !== "Closed").slice(0, 6);
  return (
    <>
      <PageTitle icon={ChartBarIcon} title="Overview" description="Your cases and your organization’s open work."><TopActions /></PageTitle>
      <FormError text={error} />
      {!summary ? <Skeleton className="h-28" /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={SparkleIcon} value={summary.my_new} label="New for you" href="/cases" />
          <StatCard icon={FolderUserIcon} value={summary.my_open} label="Your open cases" href="/cases" />
          <StatCard icon={FolderOpenIcon} value={summary.unassigned} label="Cases with no caseworker" attention={summary.unassigned > 0} href="/cases?view=unassigned" />
          <StatCard icon={emergencies.length ? WarningIcon : FoldersIcon} value={emergencies.length || summary.organization_open}
            attention={emergencies.length > 0} emergency label={emergencies.length ? "Alerts nobody has answered" : "Open in the whole organization"} href="/cases?view=all" />
        </div>
      )}
      <Card className="mt-5">
        <CardHeader><IconTitle icon={FoldersIcon}>Your open cases</IconTitle></CardHeader>
        <CardContent>
          {!open && !error && <Skeleton className="h-24" />}
          {open?.length === 0 && <p className="text-sm text-muted-foreground">You have no open cases.</p>}
          <ul className="divide-y">
            {open?.map((c) => (
              <li key={c.id}>
                <Link href={`/cases/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-2 py-3 text-sm hover:bg-muted">
                  <span className="font-semibold">{c.case_code}</span>
                  <StatusBadge status={c.status} />
                  {c.is_emergency && (c.by_mistake ? <MistakeBadge /> : <EmergencyBadge />)}
                  {c.waiting_too_long && <WaitingBadge />}
                  <span className="ml-auto text-muted-foreground">{ago(c.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" className="mt-4"><Link href="/cases">See all cases</Link></Button>
        </CardContent>
      </Card>
    </>
  );
}
