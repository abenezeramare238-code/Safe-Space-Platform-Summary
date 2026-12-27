"use client";

import { BookOpenTextIcon, DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { LANGUAGE_FIELD, ResourcePage } from "@/components/resource-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, errorText } from "@/lib/api";
import { CATEGORIES, LANGUAGE_NAMES, type Knowledge } from "@/lib/types";

function JsonTools({ rows, reload }: { rows: Knowledge[]; reload: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<unknown[] | null>(null);

  function download() {
    const json = JSON.stringify(rows.map((row) => ({ ...row, id: undefined })), null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "knowledge_base.json" }).click();
    URL.revokeObjectURL(url);
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!Array.isArray(parsed) || !parsed.length) throw new Error();
      setEntries(parsed);
    } catch { toast.error("This file is not a JSON list of entries."); }
  }

  async function send(replace: boolean) {
    try {
      const { imported } = await api<{ imported: number }>("/admin/knowledge-base/import", "POST", { replace, entries });
      toast.success(`${imported} entries imported`);
      setEntries(null);
      reload();
    } catch (e) { toast.error(errorText(e)); }
  }

  return (
    <>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={choose} />
      <Button variant="outline" onClick={() => input.current?.click()}><UploadSimpleIcon /> Import JSON</Button>
      <Button variant="outline" onClick={download}><DownloadSimpleIcon /> Export JSON</Button>
      <Dialog open={!!entries} onOpenChange={(open) => !open && setEntries(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import {entries?.length} entries</DialogTitle>
            <DialogDescription>Add them to the {rows.length} entries here, or replace everything. Export first if you want a copy.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => send(true)}>Replace everything</Button>
            <Button onClick={() => send(false)}>Add to the list</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function KnowledgePage() {
  return (
    <ResourcePage<Knowledge> pageSize={10} icon={BookOpenTextIcon}
      path="/admin/knowledge-base" title="Knowledge base" noun="Entry" empty="No entries yet. The AI can only cite what is here."
      description="The AI answers only from these entries and the questions. If nothing here fits, it says that it does not know. Have a lawyer check every legal entry. Never paste real case details."
      actions={(rows, reload) => <JsonTools rows={rows} reload={reload} />}
      fields={[
        LANGUAGE_FIELD,
        { name: "category", label: "Category", kind: "choice", options: Object.entries(CATEGORIES) },
        { name: "title", label: "Title", kind: "text", maxLength: 240 },
        { name: "content", label: "Content", kind: "long", maxLength: 6000 },
        { name: "is_active", label: "The AI may use it", kind: "switch" },
      ]}
      blank={{ language: "am", category: "law", title: "", content: "", is_active: true }}
      nameOf={(k) => k.title}
      columns={[
        { label: "Entry", className: "whitespace-normal lg:min-w-80", cell: (k) => <><p className="font-medium">{k.title}</p><p className="mt-1 line-clamp-2 text-muted-foreground">{k.content}</p></> },
        { label: "Category", cell: (k) => CATEGORIES[k.category] },
        { label: "Language", cell: (k) => LANGUAGE_NAMES[k.language] },
        { label: "Use", cell: (k) => <Badge variant="secondary">{k.is_active ? "Active" : "Off"}</Badge> },
      ]}
    />
  );
}
