"use client";

import { ArrowsClockwiseIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorText } from "@/lib/api";
import type { Organization, PartnerAccount } from "@/lib/types";
import { useData } from "@/lib/use-data";

/** 16 characters without look-alikes, from the browser's secure random source. */
function randomPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(16)), (n) => letters[n % letters.length]).join("");
}

function AccountDialog({ account, organizations, onClose, onSaved }: {
  account: PartnerAccount | null; organizations: Organization[]; onClose: () => void; onSaved: () => void;
}) {
  const [password, setPassword] = useState(randomPassword);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      if (account) await api(`/admin/partners/${account.id}`, "PATCH", { temporary_password: password });
      else await api("/admin/partners", "POST", {
        name: form.get("name"), email: form.get("email"), organization_id: form.get("organization_id"), temporary_password: password,
      });
      toast.success(account ? "Temporary password set" : "Account created");
      onSaved();
      onClose();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{account ? `New password for ${account.name}` : "Add caseworker"}</DialogTitle>
            <DialogDescription>Give them the temporary password in person or by phone. They must replace it before they can open any case.</DialogDescription>
          </DialogHeader>
          {!account && (
            <>
              <Field label="Name">{(id) => <Input id={id} name="name" required maxLength={160} />}</Field>
              <Field label="Email">{(id) => <Input id={id} name="email" type="email" required autoComplete="off" />}</Field>
              <Field label="Organization">
                {(id) => (
                  <NativeSelect id={id} name="organization_id" required defaultValue={organizations.find((o) => o.is_default)?.id ?? ""}>
                    <NativeSelectOption value="" disabled>Choose</NativeSelectOption>
                    {organizations.map((o) => <NativeSelectOption key={o.id} value={o.id}>{o.name}</NativeSelectOption>)}
                  </NativeSelect>
                )}
              </Field>
            </>
          )}
          <Field label="Temporary password" hint="Shown only now. At least 10 characters.">
            {(id) => (
              <div className="flex gap-2">
                <Input id={id} className="font-mono" value={password} minLength={10} required autoComplete="off" onChange={(e) => setPassword(e.target.value)} />
                <Button type="button" variant="outline" size="icon" aria-label="Make another password" onClick={() => setPassword(randomPassword())}><ArrowsClockwiseIcon /></Button>
              </div>
            )}
          </Field>
          <FormError text={error} />
          <DialogFooter><Button type="submit" disabled={busy}>{account ? "Set password" : "Create account"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Partners() {
  const { data, error, reload } = useData<PartnerAccount[]>("/admin/partners");
  const { data: organizations } = useData<Organization[]>("/admin/organizations");
  const [editing, setEditing] = useState<PartnerAccount | "new" | null>(null);
  const names = new Map(organizations?.map((o) => [o.id, o.name]));

  async function setActive(account: PartnerAccount, is_active: boolean) {
    try {
      await api(`/admin/partners/${account.id}`, "PATCH", { is_active });
      toast.success(is_active ? "Account turned on" : "Account turned off");
      reload();
    } catch (e) { toast.error(errorText(e)); }
  }

  return (
    <>
      <PageTitle title="Caseworkers" description="New reports go to active caseworkers in turn.">
        <Button onClick={() => setEditing("new")} disabled={!organizations}><PlusIcon /> Add caseworker</Button>
      </PageTitle>
      <FormError text={error} />
      {!data && !error && <Skeleton className="h-48" />}
      {data && (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead className="pl-5">Name</TableHead><TableHead>Organization</TableHead><TableHead>Account</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {data.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">No caseworkers yet. Reports will wait in the unassigned queue.</TableCell></TableRow>}
              {data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="py-3 pl-5"><p className="font-medium">{p.name}</p><p className="text-muted-foreground">{p.email}</p></TableCell>
                  <TableCell>{names.get(p.organization_id)}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1.5">
                      <Badge variant={p.is_active ? "secondary" : "outline"}>{p.is_active ? "Active" : "Off"}</Badge>
                      {p.must_change_password && <Badge variant="outline">Temporary password</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="pr-5 text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(p)}>New password</Button>
                    {p.is_active ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="ghost" size="sm">Turn off</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Turn off {p.name}’s account?</AlertDialogTitle>
                            <AlertDialogDescription>They are signed out now, and their open cases go to the unassigned queue of their organization.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep it on</AlertDialogCancel>
                            <AlertDialogAction variant="destructive" onClick={() => setActive(p, false)}>Turn off</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : <Button variant="ghost" size="sm" onClick={() => setActive(p, true)}>Turn on</Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {editing && organizations && (
        <AccountDialog account={editing === "new" ? null : editing} organizations={organizations} onClose={() => setEditing(null)} onSaved={reload} />
      )}
    </>
  );
}
