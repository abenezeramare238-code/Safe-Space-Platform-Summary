"use client";

import { CheckCircleIcon, CircleIcon, MegaphoneIcon, PaperPlaneTiltIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { IconTitle } from "@/components/case-bits";
import { Field, FormError } from "@/components/field";
import { Pager, usePages } from "@/components/pager";
import { PageTitle } from "@/components/shell";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/lib/api";
import { formatTime } from "@/lib/time";
import type { PartnerAccount, SentAnnouncement } from "@/lib/types";
import { useData } from "@/lib/use-data";

function Compose({ onSent }: { onSent: () => void }) {
  const { data } = useData<PartnerAccount[]>("/admin/partners");
  const people = data?.filter((p) => p.is_active);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [everyone, setEveryone] = useState(true);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!everyone && !chosen.length) return setError("Choose at least one caseworker.");
    setBusy(true);
    setError(null);
    try {
      const { sent_to } = await api<{ sent_to: number }>("/admin/announcements", "POST", { title: title.trim(), text: text.trim(), to: everyone ? null : chosen });
      toast.success(`Sent to ${sent_to} ${sent_to === 1 ? "caseworker" : "caseworkers"}`);
      setTitle(""); setText(""); setChosen([]); setEveryone(true);
      onSent();
    } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }

  const row = "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm hover:bg-muted";
  return (
    <Card className="self-start">
      <CardHeader><IconTitle icon={PaperPlaneTiltIcon}>New announcement</IconTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Title">{(id) => <Input id={id} value={title} required maxLength={120} onChange={(e) => setTitle(e.target.value)} />}</Field>
          <Field label="Message" hint="Do not write anything about a person who reported.">
            {(id) => <Textarea id={id} value={text} required maxLength={2000} className="min-h-32" onChange={(e) => setText(e.target.value)} />}
          </Field>
          <fieldset>
            <legend className="mb-1 text-sm font-medium">Send to</legend>
            <label className={row}><input type="radio" name="to" checked={everyone} onChange={() => { setEveryone(true); setError(null); }} className="size-4 accent-primary" />All caseworkers{people && ` (${people.length})`}</label>
            <label className={row}><input type="radio" name="to" checked={!everyone} onChange={() => setEveryone(false)} className="size-4 accent-primary" />Only the ones I choose{!everyone && chosen.length > 0 && ` (${chosen.length})`}</label>
            {!everyone && (
              <div className="mt-1 ml-4 max-h-64 overflow-y-auto border-l pl-3">
                {people?.map((p) => (
                  <label key={p.id} className={row}>
                    <input type="checkbox" checked={chosen.includes(p.id)} className="size-4 accent-primary"
                      onChange={(e) => { setError(null); setChosen((ids) => (e.target.checked ? [...ids, p.id] : ids.filter((id) => id !== p.id))); }} />
                    <span className="min-w-0"><span className="block truncate font-medium">{p.name}</span>{p.job_title && <span className="block truncate text-xs text-muted-foreground">{p.job_title}</span>}</span>
                  </label>
                ))}
                {people?.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">No active caseworkers.</p>}
              </div>
            )}
          </fieldset>
          <FormError text={error} />
          <Button type="submit" size="lg" disabled={busy}><PaperPlaneTiltIcon weight="fill" /> {busy ? "Sending" : "Send"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function Sent({ item, onDeleted }: { item: SentAnnouncement; onDeleted: () => void }) {
  const read = item.readers.filter((r) => r.read_at).length;
  async function remove() {
    try { await api(`/admin/announcements/${item.id}`, "DELETE"); toast.success("Announcement deleted"); } catch (e) { toast.error(errorText(e)); }
    onDeleted();
  }
  return (
    <li className="border-t px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{item.title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{formatTime(item.created_at)}</p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Delete ${item.title}`}><TrashIcon /></Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this announcement?</AlertDialogTitle>
              <AlertDialogDescription>Caseworkers will no longer see “{item.title}”. This cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction onClick={remove}>Delete</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <p className="mt-2 text-sm break-words whitespace-pre-wrap">{item.text}</p>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground"><Badge variant="secondary" className="mr-2">{item.to_all ? "All" : "Chosen"}</Badge>{read} of {item.readers.length} have read it</summary>
        <ul className="mt-2 grid gap-1.5 pl-1 sm:grid-cols-2">
          {item.readers.map((r, i) => (
            <li key={i} className="flex items-center gap-2">
              {r.read_at ? <CheckCircleIcon weight="fill" className="size-4 shrink-0 text-primary" /> : <CircleIcon className="size-4 shrink-0 text-muted-foreground" />}
              <span className="truncate">{r.name}</span><span className="sr-only">{r.read_at ? "has read it" : "has not read it"}</span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export default function AnnouncementsPage() {
  const { data, error, reload } = useData<SentAnnouncement[]>("/admin/announcements");
  const list = usePages(data, 5);
  return (
    <>
      <PageTitle icon={MegaphoneIcon} title="Announcements" description="A message opens on the caseworker’s screen and stays in their notifications." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Compose onSent={() => { list.setPage(0); reload(); }} />
        <Card className="gap-3 self-start pb-0">
          <CardHeader><IconTitle icon={MegaphoneIcon}>Sent</IconTitle></CardHeader>
          <FormError text={error} />
          {!data && !error && <Skeleton className="m-5 h-32" />}
          {data?.length === 0 && <p className="px-5 pb-6 text-sm text-muted-foreground">Nothing sent yet.</p>}
          <ul>{list.shown?.map((a) => <Sent key={a.id} item={a} onDeleted={reload} />)}</ul>
          <Pager {...list} />
        </Card>
      </div>
    </>
  );
}
