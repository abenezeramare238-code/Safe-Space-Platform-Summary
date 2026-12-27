"use client";

import { PencilSimpleIcon, PlusIcon, TrashIcon, type Icon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { Field, FormError } from "@/components/field";
import { Pager, usePages } from "@/components/pager";
import { PageTitle } from "@/components/shell";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/lib/api";
import { useData } from "@/lib/use-data";

type Value = string | boolean | null;
type Values = Record<string, Value>;

export interface FieldSpec {
  name: string;
  label: string;
  kind: "text" | "long" | "choice" | "switch";
  hint?: string;
  optional?: boolean;
  maxLength?: number;
  options?: [string, string][];
}

export interface Column<T> { label: string; cell: (row: T) => React.ReactNode; className?: string }

function EditDialog<T extends { id: string }>({ path, noun, fields, blank, row, onClose, onSaved }: {
  path: string; noun: string; fields: FieldSpec[]; blank: Values; row: T | null;
  onClose: () => void; onSaved: () => void;
}) {
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map((f) => [f.name, row ? ((row as unknown as Values)[f.name] ?? "") : blank[f.name]])));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (name: string, value: Value) => setValues((old) => ({ ...old, [name]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const body = Object.fromEntries(Object.entries(values).map(([k, v]) => {
      const value = typeof v === "string" ? v.trim() : v;
      return [k, value === "" ? null : value];
    }));
    try {
      await api(row ? `${path}/${row.id}` : path, row ? "PUT" : "POST", body);
      toast.success(`${noun} saved`);
      onSaved();
      onClose();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto" aria-describedby={undefined}>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader><DialogTitle>{row ? `Edit ${noun.toLowerCase()}` : `Add ${noun.toLowerCase()}`}</DialogTitle></DialogHeader>
          {fields.map((f) => (
            <Field key={f.name} label={f.optional ? `${f.label} (optional)` : f.label} hint={f.hint}>
              {(id) => {
                const value = values[f.name];
                if (f.kind === "switch") return <Switch id={id} checked={!!value} onCheckedChange={(v) => set(f.name, v)} />;
                const common = { id, value: String(value ?? ""), required: !f.optional };
                if (f.kind === "choice") {
                  return (
                    <NativeSelect {...common} onChange={(e) => set(f.name, e.target.value)}>
                      <NativeSelectOption value="" disabled>Choose</NativeSelectOption>
                      {f.options?.map(([v, label]) => <NativeSelectOption key={v} value={v}>{label}</NativeSelectOption>)}
                    </NativeSelect>
                  );
                }
                return f.kind === "long"
                  ? <Textarea {...common} maxLength={f.maxLength} className="min-h-32" onChange={(e) => set(f.name, e.target.value)} />
                  : <Input {...common} maxLength={f.maxLength} onChange={(e) => set(f.name, e.target.value)} />;
              }}
            </Field>
          ))}
          <FormError text={error} />
          <DialogFooter><Button type="submit" disabled={busy}>Save</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A list with add, edit and delete, used by every admin content page. */
export function ResourcePage<T extends { id: string }>(props: {
  icon?: Icon; path: string; title: string; description: string; noun: string; empty: string;
  fields: FieldSpec[]; blank: Values; columns: Column<T>[]; nameOf: (row: T) => string;
  /** Shown inside another page, so it gets a smaller heading. */
  embedded?: boolean;
  /** Rows on one page. Without it, everything is shown. */
  pageSize?: number;
  actions?: (rows: T[], reload: () => void) => React.ReactNode;
}) {
  const { data, error, reload } = useData<T[]>(props.path);
  const list = usePages(data, props.pageSize ?? 1000);
  const [editing, setEditing] = useState<T | "new" | null>(null);

  async function remove(row: T) {
    try {
      await api(`${props.path}/${row.id}`, "DELETE");
      toast.success(`${props.noun} deleted`);
      reload();
    } catch (e) { toast.error(errorText(e)); }
  }

  return (
    <>
      <PageTitle icon={props.icon} title={props.title} description={props.description} small={props.embedded}>
        {data && props.actions?.(data, reload)}
        <Button onClick={() => setEditing("new")}><PlusIcon /> Add {props.noun.toLowerCase()}</Button>
      </PageTitle>
      <FormError text={error} />
      {!data && !error && <Skeleton className="h-48" />}
      {data && (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                {props.columns.map((c) => <TableHead key={c.label} className="first:pl-5">{c.label}</TableHead>)}
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.length === 0 && (
                <TableRow><TableCell colSpan={props.columns.length + 1} className="py-10 text-center text-muted-foreground">{props.empty}</TableCell></TableRow>
              )}
              {list.shown?.map((row) => (
                <TableRow key={row.id}>
                  {props.columns.map((c, i) => <TableCell key={c.label} data-label={i ? c.label : undefined} className={`py-3 align-top lg:first:pl-5 ${c.className ?? ""}`}>{c.cell(row)}</TableCell>)}
                  <TableCell className="align-top whitespace-nowrap lg:w-0">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${props.nameOf(row)}`} onClick={() => setEditing(row)}><PencilSimpleIcon /></Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${props.nameOf(row)}`}><TrashIcon /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this {props.noun.toLowerCase()}?</AlertDialogTitle>
                          <AlertDialogDescription>“{props.nameOf(row)}” will be removed. This cannot be undone.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep it</AlertDialogCancel>
                          <AlertDialogAction onClick={() => remove(row)}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager {...list} />
        </Card>
      )}
      {editing && (
        <EditDialog path={props.path} noun={props.noun} fields={props.fields} blank={props.blank}
          row={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />
      )}
    </>
  );
}

export const LANGUAGE_FIELD: FieldSpec = {
  name: "language", label: "Language", kind: "choice",
  options: [["am", "Amharic"], ["sid", "Sidama"], ["en", "English"]],
};
