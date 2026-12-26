"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmergencyBadge, StatusBadge, WaitingBadge } from "@/components/case-bits";
import { FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAlerts } from "@/lib/alerts";
import { ago, formatTime } from "@/lib/time";
import { STATUSES, type CaseRow } from "@/lib/types";
import { useData } from "@/lib/use-data";

const VIEWS = { mine: "My cases", unassigned: "Unassigned", all: "Whole organization" } as const;
const EMPTY = {
  mine: "No cases are assigned to you.",
  unassigned: "Every open case has a caseworker.",
  all: "Your organization has no cases yet.",
};

export default function Cases() {
  const router = useRouter();
  const { version, summary } = useAlerts();
  const [view, setView] = useState<keyof typeof VIEWS>("mine");
  const [status, setStatus] = useState("");
  const query = new URLSearchParams({ view, ...(status && { status }) });
  const { data, error } = useData<CaseRow[]>(`/partner/cases?${query}`, version);
  const counts = { mine: summary?.my_open, unassigned: summary?.unassigned, all: summary?.organization_open };

  return (
    <>
      <PageTitle title="Cases" description="Numbers count open cases." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onValueChange={(v) => setView(v as keyof typeof VIEWS)}>
          <TabsList className="flex-wrap">
            {Object.entries(VIEWS).map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label} <span className="text-muted-foreground tabular-nums">{counts[key as keyof typeof VIEWS] ?? ""}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <NativeSelectOption value="">Any status</NativeSelectOption>
          {STATUSES.map((s) => <NativeSelectOption key={s}>{s}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <FormError text={error} />
      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Case</TableHead><TableHead>Status</TableHead>
              <TableHead>Caseworker</TableHead><TableHead>Received</TableHead><TableHead>Last change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data && !error && [1, 2, 3].map((n) => (
              <TableRow key={n}><TableCell colSpan={5} className="px-5"><Skeleton className="h-6" /></TableCell></TableRow>
            ))}
            {data?.length === 0 && (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                {status ? "No cases have this status." : EMPTY[view]}
              </TableCell></TableRow>
            )}
            {data?.map((c) => (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => router.push(`/cases/${c.id}`)}>
                <TableCell data-label="Case" className="py-3 lg:pl-5">
                  <span className="flex items-center gap-2">
                    <Link href={`/cases/${c.id}`} className="font-mono font-medium underline-offset-4 hover:underline"
                      onClick={(e) => e.stopPropagation()}>{c.case_code}</Link>
                    {c.is_emergency && <EmergencyBadge />}
                    {c.waiting_too_long && <WaitingBadge />}
                  </span>
                </TableCell>
                <TableCell data-label="Status"><StatusBadge status={c.status} /></TableCell>
                <TableCell data-label="Caseworker">{c.assigned_name ?? <span className="text-muted-foreground">Nobody yet</span>}</TableCell>
                <TableCell data-label="Received" title={formatTime(c.created_at)}>{ago(c.created_at)}</TableCell>
                <TableCell data-label="Last change" title={formatTime(c.updated_at)}>{ago(c.updated_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
