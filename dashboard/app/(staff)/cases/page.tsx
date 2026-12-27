"use client";

import { ArrowSquareOutIcon, CopyIcon, DotsThreeIcon, FoldersIcon, FunnelSimpleIcon, HandWavingIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmergencyBadge, StatusBadge, WaitingBadge } from "@/components/case-bits";
import { FormError } from "@/components/field";
import { Pager, usePages } from "@/components/pager";
import { PageTitle } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAlerts } from "@/lib/alerts";
import { api, errorText } from "@/lib/api";
import { ago, formatTime } from "@/lib/time";
import { STATUSES, type CaseRow } from "@/lib/types";
import { useData } from "@/lib/use-data";

const VIEWS = { mine: "My cases", unassigned: "Unassigned", all: "Whole organization" } as const;
const EMPTY = {
  mine: "No cases are assigned to you.",
  unassigned: "Every open case has a caseworker.",
  all: "Your organization has no cases yet.",
};

/** Overview links here with ?view=. The page only ever runs in the browser, after sign-in. */
function firstView(): keyof typeof VIEWS {
  const wanted = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("view") ?? place.view;
  return wanted && wanted in VIEWS ? (wanted as keyof typeof VIEWS) : "mine";
}

function RowMenu({ row, onChanged }: { row: CaseRow; onChanged: () => void }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(row.case_code);
      toast.success("Case code copied");
    } catch { toast.error("The browser did not allow copying."); }
  }
  async function claim() {
    try {
      await api(`/partner/cases/${row.id}/claim`, "POST");
      toast.success("The case is yours");
    } catch (e) { toast.error(errorText(e)); }
    onChanged();
  }
  // An emergency nobody has answered is taken with "I am responding", not here.
  const free = !row.assigned_to && row.status !== "Closed" && !(row.is_emergency && row.status === "New");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm" className="h-8 rounded-lg border-border" aria-label={`More for ${row.case_code}`}><DotsThreeIcon weight="bold" className="size-5" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem asChild><Link href={`/cases/${row.id}`}><ArrowSquareOutIcon /> Open case</Link></DropdownMenuItem>
        {free && <DropdownMenuItem onSelect={() => void claim()}><HandWavingIcon /> Take this case</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => void copy()}><CopyIcon /> Copy case code</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Where she was in the list, so that coming back from a case does not start again at page 1. */
const place = { view: "", status: "", page: 0 };

export default function Cases() {
  const router = useRouter();
  const { version, summary, changed } = useAlerts();
  const [view, setView] = useState(firstView);
  const [status, setStatus] = useState(() => (view === place.view ? place.status : ""));
  const query = new URLSearchParams({ view, ...(status && { status }) });
  const { data, error } = useData<CaseRow[]>(`/partner/cases?${query}`, version);
  const list = usePages(data, 12, view === place.view ? place.page : 0);
  const { page, setPage } = list;
  useEffect(() => { if (data) Object.assign(place, { view, status, page }); }, [data, view, status, page]);
  const counts = { mine: summary?.my_open, unassigned: summary?.unassigned, all: summary?.organization_open };

  return (
    <>
      <PageTitle icon={FoldersIcon} title="Cases" description="Numbers count open cases.">
        <NativeSelect icon={<FunnelSimpleIcon />} aria-label="Filter by status" className="rounded-full border-border" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          <NativeSelectOption value="">Any status</NativeSelectOption>
          {STATUSES.map((s) => <NativeSelectOption key={s}>{s}</NativeSelectOption>)}
        </NativeSelect>
      </PageTitle>
      <Tabs className="mb-3" value={view} onValueChange={(v) => { setView(v as keyof typeof VIEWS); setPage(0); }}>
          <TabsList className="flex-wrap">
            {Object.entries(VIEWS).map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label} <span className="font-bold tabular-nums">{counts[key as keyof typeof VIEWS] ?? ""}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      <FormError text={error} />
      <Card className="gap-0 overflow-hidden py-1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Case</TableHead><TableHead>Status</TableHead>
              <TableHead>Caseworker</TableHead><TableHead>Received</TableHead><TableHead>Last change</TableHead><TableHead><span className="sr-only">More</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data && !error && [1, 2, 3].map((n) => (
              <TableRow key={n}><TableCell colSpan={6} className="px-5"><Skeleton className="h-6" /></TableCell></TableRow>
            ))}
            {data?.length === 0 && (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                {status ? "No cases have this status." : EMPTY[view]}
              </TableCell></TableRow>
            )}
            {list.shown?.map((c) => (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => router.push(`/cases/${c.id}`)}>
                <TableCell data-label="Case" className="py-3 lg:pl-5">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link href={`/cases/${c.id}`} className="font-semibold underline-offset-4 lg:min-w-24 hover:underline"
                      onClick={(e) => e.stopPropagation()}>{c.case_code}</Link>
                    {c.is_emergency && <EmergencyBadge />}
                    {c.waiting_too_long && <WaitingBadge />}
                  </span>
                </TableCell>
                <TableCell data-label="Status"><StatusBadge status={c.status} /></TableCell>
                <TableCell data-label="Caseworker">{c.assigned_name ?? <span className="text-muted-foreground">Nobody yet</span>}</TableCell>
                <TableCell data-label="Received" title={formatTime(c.created_at)}>{ago(c.created_at)}</TableCell>
                <TableCell data-label="Last change" title={formatTime(c.updated_at)}>{ago(c.updated_at)}</TableCell>
                <TableCell className="text-right lg:pr-5" onClick={(e) => e.stopPropagation()}><RowMenu row={c} onChanged={changed} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pager {...list} />
      </Card>
    </>
  );
}
