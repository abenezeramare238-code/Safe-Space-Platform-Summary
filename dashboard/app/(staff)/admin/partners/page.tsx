"use client";

import { ArrowsClockwiseIcon, ClockIcon, CopyIcon, EnvelopeSimpleIcon, TrashIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { IconTitle } from "@/components/case-bits";
import { Field, FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorText } from "@/lib/api";
import { ago, formatTime, isPast } from "@/lib/time";
import { INVITE_CHOICES, type Invitation, type InvitationCreated, type PartnerAccount, type SystemSettings } from "@/lib/types";
import { useData } from "@/lib/use-data";

/** 16 characters without look-alikes, from the browser's secure random source. */
function randomPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(16)), (n) => letters[n % letters.length]).join("");
}

function PasswordDialog({ account, onClose, onSaved }: { account: PartnerAccount; onClose: () => void; onSaved: () => void }) {
  const [password, setPassword] = useState(randomPassword);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api(`/admin/partners/${account.id}`, "PATCH", { temporary_password: password });
      toast.success("Temporary password set");
      onSaved();
      onClose();
    } catch (e) { setError(errorText(e)); }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>New password for {account.name}</DialogTitle>
            <DialogDescription>For someone who forgot theirs. Tell them in person or by phone. They must replace it before they can open any case.</DialogDescription>
          </DialogHeader>
          <Field label="Temporary password" hint="Shown only now. At least 10 characters.">
            {(id) => (
              <div className="flex gap-2">
                <Input id={id} className="font-mono" value={password} minLength={10} required autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
                <Button type="button" variant="outline" size="icon" aria-label="Make another password" onClick={() => setPassword(randomPassword())}><ArrowsClockwiseIcon /></Button>
              </div>
            )}
          </Field>
          <FormError text={error} />
          <DialogFooter><Button type="submit">Set password</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function InviteDialog({ usualDays, onClose, onSaved }: { usualDays: number | null; onClose: () => void; onSaved: () => void }) {
  const [email, setEmail] = useState("");
  const [days, setDays] = useState(usualDays?.toString() ?? "");
  const [result, setResult] = useState<InvitationCreated | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(await api<InvitationCreated>("/admin/invitations", "POST", { email, expires_in_days: days ? Number(days) : null }));
      onSaved();
    } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(result!.link);
      toast.success("Link copied");
    } catch { toast.error("Select the link and copy it yourself."); }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {result ? (
          <div className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{result.emailed ? `Invitation sent to ${result.email}` : `Send this link to ${result.email}`}</DialogTitle>
              <DialogDescription>
                {result.emailed ? "You can also copy the link." : "Email was not sent, so copy the link and send it yourself."} It works once, and it is shown only now. Anyone who has it can join, so send it only to this person.
              </DialogDescription>
            </DialogHeader>
            <Field label="Invitation link">
              {(id) => (
                <div className="flex gap-2">
                  <Input id={id} readOnly value={result.link} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
                  <Button type="button" onClick={copy}><CopyIcon /> Copy</Button>
                </div>
              )}
            </Field>
            <DialogFooter><Button variant="outline" onClick={onClose}>Done</Button></DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Invite a caseworker</DialogTitle>
              <DialogDescription>They choose their own password and fill in their own information.</DialogDescription>
            </DialogHeader>
            <Field label="Email">{(id) => <Input id={id} type="email" required autoFocus autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
            <Field label="Expires after">
              {(id) => (
                <NativeSelect id={id} value={days} onChange={(e) => setDays(e.target.value)}>
                  {INVITE_CHOICES.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
                </NativeSelect>
              )}
            </Field>
            <FormError text={error} />
            <DialogFooter><Button type="submit" disabled={busy}>Send invitation</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OpenInvitations({ rows, reload }: { rows: Invitation[]; reload: () => void }) {
  async function cancel(row: Invitation) {
    try {
      await api(`/admin/invitations/${row.id}`, "DELETE");
      toast.success("Invitation cancelled");
    } catch (e) { toast.error(errorText(e)); }
    reload();
  }
  return (
      <Card className="mb-6 gap-4 pb-2">
        <CardHeader><IconTitle icon={ClockIcon}>Waiting for an answer</IconTitle></CardHeader>
        <Table>
          <TableHeader className="bg-muted"><TableRow><TableHead className="pl-5">Email</TableHead><TableHead>Invited</TableHead><TableHead>Expires</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="py-3 font-medium lg:pl-5">{row.email}</TableCell>
                <TableCell data-label="Invited">{ago(row.created_at)}</TableCell>
                <TableCell data-label="Expires">{!row.expires_at ? "No time limit" : isPast(row.expires_at) ? <Badge variant="outline">Expired</Badge> : formatTime(row.expires_at)}</TableCell>
                <TableCell className="text-right lg:pr-5"><Button variant="secondary" size="sm" className="rounded-full" onClick={() => cancel(row)}>Cancel invitation</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
  );
}

export default function Partners() {
  const { data, error, reload } = useData<PartnerAccount[]>("/admin/partners");
  const { data: open, reload: reloadOpen } = useData<Invitation[]>("/admin/invitations");
  const { data: settings } = useData<SystemSettings>("/admin/settings");
  const [resetting, setResetting] = useState<PartnerAccount | null>(null);
  const [inviting, setInviting] = useState(false);

  async function setActive(account: PartnerAccount, is_active: boolean) {
    try {
      await api(`/admin/partners/${account.id}`, "PATCH", { is_active });
      toast.success(is_active ? "Account turned on" : "Account turned off");
      reload();
    } catch (e) { toast.error(errorText(e)); }
  }

  async function remove(account: PartnerAccount) {
    try {
      await api(`/admin/partners/${account.id}`, "DELETE");
      toast.success("Account deleted");
    } catch (e) { toast.error(errorText(e)); }
    reload();
  }

  return (
    <>
      <PageTitle icon={UsersThreeIcon} title="Caseworkers" description="New reports go to active caseworkers in turn.">
        <Button size="lg" className="rounded-full" onClick={() => setInviting(true)} disabled={!settings}><EnvelopeSimpleIcon /> Invite</Button>
      </PageTitle>
      <FormError text={error} />
      {!!open?.length && <OpenInvitations rows={open} reload={reloadOpen} />}
      {!data && !error && <Skeleton className="h-48" />}
      {data && (
        <Card className="overflow-hidden py-1">
          <Table>
            <TableHeader>
              <TableRow><TableHead className="pl-5">Name</TableHead><TableHead>Role and languages</TableHead><TableHead>Phone</TableHead><TableHead>Account</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {data.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No caseworkers yet. Reports will wait in the unassigned queue.</TableCell></TableRow>}
              {data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="py-3.5 lg:pl-5"><p className="font-semibold">{p.name}</p><p className="text-muted-foreground">{p.email}</p></TableCell>
                  <TableCell data-label="Role"><div><p>{p.job_title ?? "Not filled in"}</p><p className="text-muted-foreground">{p.languages}</p></div></TableCell>
                  <TableCell data-label="Phone">{p.phone ?? "Not filled in"}</TableCell>
                  <TableCell data-label="Account">
                    <span className="flex flex-wrap gap-1.5">
                      <Badge className="px-3 py-1" variant={p.is_active ? "secondary" : "outline"}>{p.is_active ? "Active" : "Off"}</Badge>
                      {!p.profile_completed && <Badge variant="outline">Profile not finished</Badge>}
                      {p.must_change_password && <Badge variant="outline">Temporary password</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="lg:pr-5">
                    <div className="flex flex-wrap items-center gap-2 lg:justify-end xl:flex-nowrap">
                    <Button variant="ghost" size="sm" className="text-primary" onClick={() => setResetting(p)}>New password</Button>
                    {p.is_active ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="secondary" size="sm" className="rounded-full bg-muted px-4 text-foreground">Turn off</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Turn off {p.name}’s account?</AlertDialogTitle>
                            <AlertDialogDescription>They are signed out now, and their open cases go to the unassigned queue.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep it on</AlertDialogCancel>
                            <AlertDialogAction onClick={() => setActive(p, false)}>Turn off</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : <Button variant="secondary" size="sm" className="rounded-full px-4" onClick={() => setActive(p, true)}>Turn on</Button>}
                    <AlertDialog>
                      <AlertDialogTrigger asChild><Button variant="outline" size="sm" className="rounded-full px-4" aria-label={`Delete ${p.name}`}><TrashIcon /> Delete</Button></AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete {p.name}’s account?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This cannot be undone. They are signed out now and cannot sign in again. Their email, phone and password are erased, and their open cases go to the unassigned queue. Only their name stays, in the history of cases they worked on.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep the account</AlertDialogCancel>
                          <AlertDialogAction onClick={() => remove(p)}>Delete account</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {resetting && <PasswordDialog account={resetting} onClose={() => setResetting(null)} onSaved={reload} />}
      {inviting && settings && <InviteDialog usualDays={settings.invite_days} onClose={() => setInviting(false)} onSaved={reloadOpen} />}
    </>
  );
}
