"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/field";
import { Pager, usePages } from "@/components/pager";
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
  const lines = `${row.amharic}${row.text ?? ""}`.includes("\n");
  const box = {
    lang: "sid", className: "max-w-[22rem]", "aria-label": `Sidama for: ${row.english}`, value: text, maxLength: 2000,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value),
  };
  return (
    <li className="grid items-center gap-x-5 gap-y-2 border-t border-border px-5 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(0,1fr)_22rem_18.5rem]">
      <div className="grid gap-0.5 text-sm">
        <p lang="am">{row.amharic}</p>
        <p className="text-muted-foreground">{row.english}</p>
      </div>
      {/* One line: long text slides sideways, so the words being typed stay in view. Texts with line breaks need more. */}
      {lines ? <Textarea {...box} rows={2} /> : <Input {...box} />}
      <div className="flex flex-wrap items-center gap-3 md:col-start-2 xl:col-start-3 xl:justify-between">
          <Badge variant={row.checked ? "secondary" : "outline"}>{row.checked ? "Checked" : row.text ? "Machine translation" : "Missing, shown in Amharic"}</Badge>
          {(!row.checked || text !== row.text) && (
            <Button type="button" size="sm" variant="outline" disabled={busy || !text.trim()} onClick={save}>
              {text === row.text ? "This is correct" : "Save"}
            </Button>
          )}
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

  const wanted = find.trim().toLowerCase();
  const list = usePages(data?.rows.filter((r) => (!unchecked || !r.checked)
    && [r.amharic, r.english, r.text ?? ""].some((v) => v.toLowerCase().includes(wanted))), 10);

  if (!data) return error ? <FormError text={error} /> : <Skeleton className="h-64" />;
  const missing = data.rows.filter((r) => !r.text).length;
  const checked = data.rows.filter((r) => r.checked).length;

  return (
    <Card className="max-w-6xl gap-3 pb-0">
      <CardHeader>
        <CardTitle>The app in Sidaamu Afoo</CardTitle>
        <CardDescription>
          Addis AI translates these from Amharic. A machine makes mistakes, so ask a Sidama speaker to read them, starting with the emergency texts.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="mr-auto text-sm" aria-live="polite">
          {data.rows.length - missing} of {data.rows.length} translated, {checked} checked by a person.
          {working && " Translating now."}
          {asked && !working && missing > 0 && " Some are still missing. Use Test Addis AI on the System tab to see why."}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Input className="w-64" type="search" aria-label="Find a text" placeholder="Find a text" value={find} onChange={(e) => { setFind(e.target.value); list.setPage(0); }} />
          <label className="flex items-center gap-2 text-sm"><Switch checked={unchecked} onCheckedChange={setUnchecked} />Only unchecked</label>
        </div>
        </div>
        {missing > 0 && <Button type="button" className="w-fit" disabled={working} onClick={translate}>{working ? "Translating" : "Translate the missing texts"}</Button>}
        <FormError text={problem} />
        {!list.total && <p className="pb-4 text-sm text-muted-foreground">No text matches.</p>}
      </CardContent>
      <div>
        <ul>{list.shown?.map((r) => <Row key={`${r.key} ${r.text}`} row={r} onSaved={reload} />)}</ul>
        {list.pages > 1 && <div className="border-t border-border"><Pager {...list} /></div>}
      </div>
    </Card>
  );
}
