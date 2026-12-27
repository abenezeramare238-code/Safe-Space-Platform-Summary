"use client";

import {
  ArrowCircleRightIcon, BellSlashIcon, ArrowLeftIcon, CalendarDotsIcon, ClockCounterClockwiseIcon, FileTextIcon, FloppyDiskIcon,
  HandWavingIcon, MapPinIcon, ShareFatIcon, ShieldWarningIcon, UserIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EmergencyBadge, IconTitle, MistakeBadge, StatusBadge, WaitingBadge } from "@/components/case-bits";
import { Field, FormError } from "@/components/field";
import { LocationMap } from "@/components/location-map";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAlerts } from "@/lib/alerts";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { formatTime } from "@/lib/time";
import { LANGUAGE_NAMES, STATUSES, type CaseDetail, type HistoryRow, type Status } from "@/lib/types";
import { useData } from "@/lib/use-data";

const ACTIONS: Record<string, string> = {
  created: "Report received", assigned: "Assigned", unassigned: "Moved to the unassigned queue",
  claimed: "Taken from the queue", escalated: "Escalated", emergency: "Emergency alert received",
  acknowledged: "Responded to the alert", edited: "She changed her report in the app",
  mistake: "She said that she pressed the button by mistake", alert_cancelled: "Alert cancelled",
};

const describe = (h: HistoryRow) =>
  h.action === "status" ? `Status: ${h.from_status} to ${h.to_status}` : (ACTIONS[h.action] ?? h.action);

const Info = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words">{children}</dd></div>
);

function StatusForm({ item, onDone }: { item: CaseDetail; onDone: () => void }) {
  const [status, setStatus] = useState<Status>(item.status);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const router = useRouter();
  async function save() {
    setBusy(true);
    try {
      await api(`/partner/cases/${item.id}/status`, "POST", { status, note: note.trim() || null });
      setNote("");
      onDone();
      if (status === "Closed") {
        toast.success(`${item.case_code} is closed and is now in History`, { action: { label: "Open History", onClick: () => router.push("/history") } });
        router.push("/cases");
        return;
      }
      toast.success(`Status is now ${status}`);
    } catch (e) { toast.error(errorText(e)); }
    setBusy(false);
  }
  return (
    <div className="grid gap-3">
      <Field label="Status" hint="She sees the status when she checks her case.">
        {(id) => (
          <NativeSelect id={id} value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUSES.map((s) => <NativeSelectOption key={s}>{s}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </Field>
      <Field label="Note (optional)" hint="Only your organization sees it.">
        {(id) => <Textarea id={id} value={note} placeholder="Add a note..." maxLength={1000} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      <Button size="lg" className="rounded-full" onClick={() => (status === "Closed" ? setAsking(true) : void save())} disabled={busy || status === item.status}><FloppyDiskIcon /> Save status</Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close case {item.case_code}?</AlertDialogTitle>
            <AlertDialogDescription>
              It leaves the Cases page and moves to History. She sees that her case is closed, and she can no longer change her report. You can reopen it from History.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void save()}>Yes, close it</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Escalate({ item, onDone }: { item: CaseDetail; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { data: all } = useData<{ id: string; name: string }[]>("/partner/coworkers", Number(open));
  const coworkers = all?.filter((c) => c.id !== item.assigned_to);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await api(`/partner/cases/${item.id}/escalate`, "POST", { to_user_id: to, reason });
      toast.success("Case escalated");
      setOpen(false); setTo(""); setReason("");
      onDone();
    } catch (e) { setError(errorText(e)); }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="lg" variant="outline" className="rounded-full"><ShareFatIcon /> Escalate to a coworker</Button></DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Escalate {item.case_code}</DialogTitle>
            <DialogDescription>The case moves to them, and they are told straight away.</DialogDescription>
          </DialogHeader>
          {coworkers?.length === 0 ? (
            <p className="text-sm">There is no other active caseworker in your organization.</p>
          ) : (
            <>
              <Field label="Coworker">
                {(id) => (
                  <NativeSelect id={id} value={to} required onChange={(e) => setTo(e.target.value)}>
                    <NativeSelectOption value="" disabled>Choose a person</NativeSelectOption>
                    {coworkers?.map((c) => <NativeSelectOption key={c.id} value={c.id}>{c.name}</NativeSelectOption>)}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Reason (required)" hint="Saved in the case history.">
                {(id) => <Textarea id={id} value={reason} required minLength={3} maxLength={1000} onChange={(e) => setReason(e.target.value)} />}
              </Field>
              <FormError text={error} />
              <DialogFooter><Button type="submit" disabled={!to || reason.trim().length < 3}>Escalate case</Button></DialogFooter>
            </>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function CasePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useSession();
  const { version, changed, emergencies, respond } = useAlerts();
  const { data: item, error } = useData<CaseDetail>(`/partner/cases/${id}`, version);

  const back = (
    <Button asChild variant="ghost" size="sm" className="mb-1 -ml-3"><Link href={item?.status === "Closed" ? "/history" : "/cases"}><ArrowLeftIcon /> {item?.status === "Closed" ? "History" : "Cases"}</Link></Button>
  );
  if (!item) return <>{back}{error ? <FormError text={error} /> : <Skeleton className="h-64" />}</>;

  const alert = emergencies.find((e) => e.id === item.id);
  const waiting = item.is_emergency && !item.acknowledged_at && !item.by_mistake;

  async function claim() {
    try {
      await api(`/partner/cases/${id}/claim`, "POST");
      toast.success("The case is yours");
    } catch (e) { toast.error(errorText(e)); }
    changed();
  }

  async function cancelAlert() {
    try {
      await api(`/partner/cases/${id}/cancel-alert`, "POST");
      toast.success("The alert is cancelled and is now in History");
      changed();
      router.push("/cases");
    } catch (e) { toast.error(errorText(e)); changed(); }
  }

  return (
    <>
      {back}
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{item.case_code}</h1>
        <StatusBadge status={item.status} />
        {item.is_emergency && <EmergencyBadge />}
        {item.by_mistake && <MistakeBadge />}
        {item.waiting_too_long && <WaitingBadge />}
        <p className="flex basis-full items-center gap-2 text-sm text-muted-foreground">
          <CalendarDotsIcon className="size-5 shrink-0" />
          Received {formatTime(item.created_at)} · {item.assigned_name
            ? `Assigned to ${item.assigned_to === me?.id ? "you" : item.assigned_name}` : "Nobody has this case yet"}
        </p>
      </header>
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem] xl:grid-cols-[1fr_24rem]">
        <div className="grid content-start gap-4">
          {item.by_mistake && item.status !== "Closed" && (
            <div className="flex gap-3 rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
              <BellSlashIcon weight="fill" className="size-5 shrink-0" />
              <div className="grid justify-items-start gap-3">
                <div>
                  <p className="font-semibold">She says she pressed Emergency by mistake</p>
                  <p className="mt-1">The alarm has stopped for everyone. Someone else could have made her press this, so if anything seems wrong, take the case and follow it up. If it was a mistake, cancel the alert.</p>
                </div>
                <Button onClick={() => void cancelAlert()}><BellSlashIcon /> Cancel this alert</Button>
              </div>
            </div>
          )}
          {!item.is_emergency && (
            <div className="flex gap-3 rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
              <ShieldWarningIcon weight="fill" className="size-5 shrink-0" />
              <div>
                <p className="font-semibold">Contact her safely</p>
                <p className="mt-1 whitespace-pre-wrap">{item.contact_note
                  ? `She wrote: ${item.contact_note}`
                  : "She left no instructions. Someone else may answer or read messages, so do not say who you are until you know it is her."}</p>
              </div>
            </div>
          )}
          {item.is_emergency && (
            <Card>
              <CardHeader><IconTitle icon={MapPinIcon}>Location</IconTitle></CardHeader>
              <CardContent className="grid gap-4 text-sm">
                {item.latitude !== null && item.longitude !== null ? (
                  <>
                    <dl className="grid gap-4 sm:grid-cols-3">
                      <Info label="Coordinates"><span className="font-mono">{item.latitude.toFixed(6)}, {item.longitude.toFixed(6)}</span></Info>
                      <Info label="Accuracy">{item.location_accuracy_m === null ? "Unknown" : `About ${Math.round(item.location_accuracy_m)} m`}</Info>
                      <Info label="How recent">{item.location_is_last_known ? "Last known place, may be old" : "Taken when she sent the alert"}</Info>
                    </dl>
                    <LocationMap latitude={item.latitude} longitude={item.longitude} />
                    <Button asChild variant="outline" className="w-fit">
                      <a href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`} target="_blank" rel="noreferrer">
                        <MapPinIcon weight="fill" /> Open in Google Maps
                      </a>
                    </Button>
                  </>
                ) : <p>Her phone could not send a location.</p>}
                <p className="text-muted-foreground">An emergency alert carries no name or phone number.</p>
              </CardContent>
            </Card>
          )}
          {item.details && (
            <Card>
              <CardHeader><IconTitle icon={FileTextIcon}>What she reported</IconTitle></CardHeader>
              <CardContent>
                <p className="max-w-prose whitespace-pre-wrap">{item.details}</p>
                <p className="mt-4 text-xs text-muted-foreground">Written in the app in {LANGUAGE_NAMES[item.language]}.</p>
              </CardContent>
            </Card>
          )}
          {item.phone && (
            <Card>
              <CardHeader><IconTitle icon={UserIcon}>Person</IconTitle></CardHeader>
              <CardContent>
                <dl className="grid gap-4 text-sm sm:grid-cols-3">
                  <Info label="Name">{item.name ?? "Not given"}</Info>
                  <Info label="Phone"><a className="underline underline-offset-4" href={`tel:${item.phone?.replace(/[^+\d]/g, "")}`}>{item.phone}</a></Info>
                  <Info label="Address">{item.address}</Info>
                </dl>
              </CardContent>
            </Card>
          )}
        </div>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader><IconTitle icon={ArrowCircleRightIcon}>Your next step</IconTitle></CardHeader>
            <CardContent className="grid gap-4">
              {waiting ? (
                <Button variant="destructive" onClick={() => alert && respond(alert)} disabled={!alert}>I am responding</Button>
              ) : (
                <>
                  {!item.assigned_to && <Button onClick={claim}><HandWavingIcon /> Take this case</Button>}
                  <StatusForm key={item.status} item={item} onDone={changed} />
                  <Escalate item={item} onDone={changed} />
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><IconTitle icon={ClockCounterClockwiseIcon}>History</IconTitle></CardHeader>
            <CardContent>
              <ol className="text-sm">
                {[...item.history].reverse().map((h) => (
                  <li key={h.id} className="relative pb-5 pl-7 before:absolute before:top-3 before:bottom-0 before:left-[5px] before:w-0.5 before:bg-[var(--line-soft)] last:pb-0 last:before:hidden">
                    <span aria-hidden className="absolute top-1 left-0 size-3 rounded-full bg-primary" />
                    <p className="font-medium">{describe(h)}</p>
                    {h.reason && <p className="mt-0.5 break-words whitespace-pre-wrap">{h.reason}</p>}
                    <p className="mt-0.5 text-xs text-muted-foreground">{formatTime(h.created_at)}{h.actor_name && `, ${h.actor_name}`}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
