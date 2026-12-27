"use client";

import { GearSixIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { AlarmSound } from "@/components/alarm-sound";
import { Contacts } from "@/components/contacts";
import { Field, FormError } from "@/components/field";
import { PageTitle } from "@/components/shell";
import { SidamaTexts } from "@/components/sidama-texts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { INVITE_CHOICES, type AiCheck, type SystemSettings } from "@/lib/types";
import { useData } from "@/lib/use-data";

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
      <CardContent className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

const CHECKS: Record<AiCheck["name"], string> = {
  chat: "Chat", sidama: "Sidama translation", read_aloud: "Reading aloud", speech_to_text: "Speech to text",
};

function reason({ code, detail }: AiCheck): string {
  const known: Record<string, string> = {
    not_configured: "There is no ADDIS_API_KEY in the server’s .env file.",
    http_401: "Addis AI does not accept the key. Copy it again into .env.",
    http_402: "The Addis AI account has too little credit. Top it up on their website.",
    http_403: "This key is not allowed to use the service. Check it on the Addis AI website.",
    http_429: "Addis AI is busy. Try again in a minute.",
    timeout: "Addis AI took too long. Try again.",
    network: "The server cannot reach Addis AI. Check its internet connection.",
    needs_read_aloud: "Not tested, because it uses the audio from reading aloud.",
    nothing_heard: "Addis AI answered, but heard no words.",
  };
  const text = known[code ?? ""] ?? (code?.startsWith("http_5") ? "Addis AI has a problem on its side. Try again later." : "Addis AI did not accept the request.");
  return detail || !known[code ?? ""] ? `${text} (${[code, detail].filter(Boolean).join(", ")})` : text;
}

function TestAi() {
  const [results, setResults] = useState<AiCheck[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    setError(null);
    setResults(null);
    try { setResults(await api<AiCheck[]>("/admin/settings/test-ai", "POST")); } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="button" variant="outline" disabled={busy} onClick={run}>{busy ? "Testing, up to a minute" : "Test Addis AI"}</Button>
        <p className="min-w-52 flex-1 text-xs text-muted-foreground">Sends one test sentence through each service. It uses a little credit.</p>
      </div>
      <FormError text={error} />
      {results && (
        <ul className="grid gap-2 text-sm" aria-live="polite">
          {results.map((r) => (
            <li key={r.name} className="flex flex-wrap items-baseline gap-2">
              <Badge variant={r.ok ? "secondary" : "outline"}>{r.ok ? "Works" : "Failed"}</Badge>
              <span className="font-medium">{CHECKS[r.name]}</span>
              {!r.ok && <span className="basis-full text-muted-foreground">{reason(r)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const Ready = ({ ok, yes, no }: { ok: boolean; yes: string; no: string }) => (
  <p className="flex flex-wrap items-center gap-2 text-sm">
    <Badge variant={ok ? "secondary" : "outline"}>{ok ? "Ready" : "Not set up"}</Badge>{ok ? yes : no}
  </p>
);

function SettingsForm({ saved, onSaved }: { saved: SystemSettings; onSaved: (s: SystemSettings) => void }) {
  const [v, setV] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (part: Partial<SystemSettings>) => setV((old) => ({ ...old, ...part }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await api<SystemSettings>("/admin/settings", "PUT", {
        ...v, tutorial_url: v.tutorial_url?.trim() || null, police_phone: v.police_phone?.trim() || null,
      }));
      toast.success("Settings saved");
    } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="grid max-w-5xl gap-4 xl:ml-10">
      <Section title="Name" description="Shown on this dashboard and in invitations. The app’s home page shows the logo, and its disguise does not change.">
        <Field label="Platform name">{(id) => <Input id={id} className="max-w-sm" value={v.platform_name} required maxLength={60} onChange={(e) => set({ platform_name: e.target.value })} />}</Field>
        <Field label="Tagline">{(id) => <Input id={id} className="max-w-sm" value={v.tagline} required maxLength={160} onChange={(e) => set({ tagline: e.target.value })} />}</Field>
      </Section>
      <Section title="The app" description="Phones pick up changes the next time they are online.">
        <div className="grid gap-4">
        <Field label="Tutorial video" hint="A YouTube link that starts with https://. In the app it is under Settings, Support and contact.">
          {(id) => <Input id={id} className="max-w-sm" type="url" value={v.tutorial_url ?? ""} maxLength={300} placeholder="https://youtu.be/..." onChange={(e) => set({ tutorial_url: e.target.value })} />}
        </Field>
        <Field label="Police number" hint="Leave empty to hide the police button.">
          {(id) => <Input id={id} className="max-w-48" value={v.police_phone ?? ""} pattern="\+?[0-9]{3,15}" onChange={(e) => set({ police_phone: e.target.value })} />}
        </Field>
        </div>
        <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
        <Field label="AI legal advisor" hint="When off, the app offers a report or a call instead.">
          {(id) => <Switch id={id} checked={v.advisor_enabled} onCheckedChange={(on) => set({ advisor_enabled: on })} />}
        </Field>
        <Field label="Speaking and reading aloud" hint="Sends voice to Addis AI. When off, she can only type.">
          {(id) => <Switch id={id} checked={v.voice_enabled} disabled={!v.advisor_enabled} onCheckedChange={(on) => set({ voice_enabled: on })} />}
        </Field>
        </div>
        <Ready ok={v.advisor_ready} yes="An Addis AI key is in place." no="Add ADDIS_API_KEY to the server’s .env file." />
        <TestAi />
        </div>
      </Section>
      <Section title="Cases, alarm and invitations" description="For caseworkers.">
        <Field label="Mark a new case as waiting too long after (hours)">
          {(id) => <Input id={id} type="number" min={1} max={720} required value={v.waiting_hours} className="w-28" onChange={(e) => set({ waiting_hours: Number(e.target.value) })} />}
        </Field>
        <Field label="Invitations usually expire after">
          {(id) => (
            <NativeSelect id={id} value={v.invite_days?.toString() ?? ""} onChange={(e) => set({ invite_days: e.target.value ? Number(e.target.value) : null })}>
              {INVITE_CHOICES.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          )}
        </Field>
        <div className="lg:col-span-2"><AlarmSound value={v.alarm_sound} file={v.alarm_audio_name} onChange={(alarm_sound) => set({ alarm_sound })} onFile={(alarm_audio_name) => set({ alarm_audio_name })} /></div>
        <div className="lg:col-span-2"><Ready ok={v.email_ready} yes="Invitations are sent by email." no="Copy each invitation link yourself, or add the SMTP values to the server’s .env file." /></div>
      </Section>
      <div className="flex items-center gap-4"><Button type="submit" size="lg" disabled={busy}>Save settings</Button><FormError text={error} /></div>
    </form>
  );
}

export default function SettingsPage() {
  const { setBrand } = useSession();
  const { data, error, reload } = useData<SystemSettings>("/admin/settings");
  return (
    <>
      <PageTitle icon={GearSixIcon} title="Settings" />
      <Tabs defaultValue="system">
        <TabsList><TabsTrigger value="system">System</TabsTrigger><TabsTrigger value="contacts">Contacts</TabsTrigger><TabsTrigger value="sidama">Sidama</TabsTrigger></TabsList>
        <TabsContent value="system" className="mt-2">
          <FormError text={error} />
          {data ? <SettingsForm saved={data} onSaved={(s) => { setBrand(s); reload(); }} /> : !error && <Skeleton className="h-64" />}
        </TabsContent>
        <TabsContent value="contacts" className="mt-2"><Contacts /></TabsContent>
        <TabsContent value="sidama" className="mt-2"><SidamaTexts /></TabsContent>
      </Tabs>
    </>
  );
}
