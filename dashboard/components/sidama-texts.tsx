"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/lib/api";
import type { AppText, AppTexts } from "@/lib/types";
import { useData } from "@/lib/use-data";

function Row({ row, onSaved }: { row: AppText; onSaved: () => void }) {
  const [text, setText] = useState(row.text ?? "");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await api(`/admin/texts/${row.key}`, "PUT", { text, checked: true });
      toast.success("Saved. Phones get it the next time they are online.");
      onSaved();
    } catch (e) { toast.error(errorText(e)); }
    setBusy(false);
  }
  return (
    <li className="grid gap-3 border-b border-border py-5 last:border-0 md:grid-cols-2">
      <div className="grid content-start gap-1 text-sm">
        <p lang="am">{row.amharic}</p>
        <p className="text-muted-foreground">{row.english}</p>
      </div>
      <div className="grid gap-2">
        <Textarea lang="sid" aria-label={`Sidama for: ${row.english}`} value={text} maxLength={2000} rows={2} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={row.checked ? "secondary" : "outline"}>{row.checked ? "Checked" : row.text ? "Machine translation" : "Missing, shown in Amharic"}</Badge>
          {(!row.checked || text !== row.text) && (
            <Button type="button" size="sm" variant="outline" disabled={busy || !text.trim()} onClick={save}>
              {text === row.text ? "This is correct" : "Save"}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

export function SidamaTexts() {
  const { data, error, reload } = useData<AppTexts>("/admin/texts");
  const [find, setFind] = useState("");
  const [unchecked, setUnchecked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  const working = data?.working ?? false;

  useEffect(() => {
    if (!working) return;
    const timer = setInterval(reload, 4000);
    return () => clearInterval(timer);
  }, [working, reload]);

  async function translate() {
    setProblem(null);
    try { await api("/admin/texts/translate", "POST"); setAsked(true); reload(); } catch (e) { setProblem(errorText(e)); }
  }

  if (!data) return error ? <FormError text={error} /> : <Skeleton className="h-64" />;
  const missing = data.rows.filter((r) => !r.text).length;
  const checked = data.rows.filter((r) => r.checked).length;
  const wanted = find.trim().toLowerCase();
  const shown = data.rows.filter((r) => (!unchecked || !r.checked)
    && [r.amharic, r.english, r.text ?? ""].some((v) => v.toLowerCase().includes(wanted)));

  return (
    <Card>
      <CardHeader>
        <CardTitle>The app in Sidaamu Afoo</CardTitle>
        <CardDescription>
          Addis AI translates these from Amharic. A machine makes mistakes, so ask a Sidama speaker to read them, starting with the emergency texts.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <p className="text-sm" aria-live="polite">
          {data.rows.length - missing} of {data.rows.length} translated, {checked} checked by a person.
          {working && " Translating now."}
          {asked && !working && missing > 0 && " Some are still missing. Use Test Addis AI on the System tab to see why."}
        </p>
        {missing > 0 && <Button type="button" className="w-fit" disabled={working} onClick={translate}>{working ? "Translating" : "Translate the missing texts"}</Button>}
        <FormError text={problem} />
        <div className="flex flex-wrap items-center gap-4">
          <Input className="max-w-xs" type="search" aria-label="Find a text" placeholder="Find a text" value={find} onChange={(e) => setFind(e.target.value)} />
          <label className="flex items-center gap-2 text-sm"><Switch checked={unchecked} onCheckedChange={setUnchecked} />Only unchecked</label>
        </div>
        <ul>{shown.map((r) => <Row key={`${r.key} ${r.text}`} row={r} onSaved={reload} />)}</ul>
        {!shown.length && <p className="text-sm text-muted-foreground">No text matches.</p>}
      </CardContent>
    </Card>
  );
}
