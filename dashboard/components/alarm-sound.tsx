"use client";

import { SpeakerHighIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Field, FormError } from "@/components/field";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { api, errorText, loadBytes } from "@/lib/api";
import { siren, SOUNDS, type SoundName } from "@/lib/siren";

const MAX_BYTES = 3 * 1024 * 1024;

/** The built-in alarm sounds and the admin's own file. Every choice can be heard before it is saved. */
export function AlarmSound({ value, file, onChange, onFile }: {
  value: string; file: string | null; onChange: (sound: string) => void; onFile: (name: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const loaded = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function play(sound: string) {
    setError(null);
    try {
      if (sound === "custom" && !loaded.current) {
        await siren.use(await loadBytes("/admin/settings/alarm-audio"));
        loaded.current = true;
      }
      await siren.test(sound as SoundName);
    } catch (e) { setError(errorText(e)); }
  }

  async function upload(chosen: File) {
    setBusy(true);
    setError(null);
    try {
      if (chosen.size > MAX_BYTES) throw new Error("The file is too large. The limit is 3 MB.");
      // Checked here first: a file that this browser cannot play, or that is silent, never reaches the server.
      await siren.use(await chosen.arrayBuffer());
      const { name } = await api<{ name: string }>(`/admin/settings/alarm-audio?name=${encodeURIComponent(chosen.name.slice(0, 120))}`, "PUT", chosen);
      loaded.current = true;
      onFile(name);
      onChange("custom");
      toast.success("Audio uploaded. Press Save settings to use it.");
      void siren.test("custom");
    } catch (e) { loaded.current = false; setError(errorText(e)); }
    setBusy(false);
  }

  return (
    <Field label="Alarm sound" hint="Every caseworker’s dashboard plays it when an emergency alert arrives. Your own file: MP3 or WAV, up to 3 MB. The first 30 seconds repeat.">
      {(id) => (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <NativeSelect id={id} value={value} className="max-w-64" onChange={(e) => { onChange(e.target.value); void play(e.target.value); }}>
              {Object.entries(SOUNDS).map(([name, { label }]) => <NativeSelectOption key={name} value={name}>{label}</NativeSelectOption>)}
              {file && <NativeSelectOption value="custom">My audio: {file}</NativeSelectOption>}
            </NativeSelect>
            <Button type="button" variant="outline" onClick={() => void play(value)}><SpeakerHighIcon /> Listen</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><UploadSimpleIcon /> {busy ? "Uploading" : "Upload audio"}</Button>
            <input ref={input} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" className="hidden" aria-label="Alarm audio file" tabIndex={-1}
              onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ""; if (chosen) void upload(chosen); }} />
          </div>
          <FormError text={error} />
        </div>
      )}
    </Field>
  );
}
