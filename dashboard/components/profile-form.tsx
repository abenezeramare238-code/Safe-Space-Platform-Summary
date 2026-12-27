"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Field, FormError } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { STAFF_LANGUAGES, type Me } from "@/lib/types";

export function ProfileForm({ me }: { me: Me }) {
  const { setMe } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const spoken = me.languages?.split(", ") ?? [];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const languages = form.getAll("languages");
    if (!languages.length) return setError("Choose at least one language.");
    setBusy(true);
    setError(null);
    try {
      setMe(await api<Me>("/auth/profile", "PUT", {
        name: form.get("name"), phone: form.get("phone"), job_title: form.get("job_title"), languages,
      }));
      toast.success("Profile saved");
    } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }

  return (
    <form method="post" onSubmit={submit} className="@container grid gap-4">
      <div className="grid items-start gap-4 @xl:grid-cols-3">
        <Field label="Full name">{(id) => <Input id={id} name="name" defaultValue={me.profile_completed ? me.name : ""} required minLength={2} maxLength={160} autoComplete="name" />}</Field>
        <Field label="Phone">{(id) => <Input id={id} name="phone" type="tel" defaultValue={me.phone ?? ""} required maxLength={29} autoComplete="tel" />}</Field>
        <Field label="Your role" hint="For example social worker, lawyer or faith leader.">
          {(id) => <Input id={id} name="job_title" defaultValue={me.job_title ?? ""} required maxLength={120} />}
        </Field>
      </div>
      <div className="grid gap-4 @xl:flex @xl:items-end @xl:justify-between @xl:gap-8">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Languages you can work in</legend>
          <div className="grid grid-cols-2 gap-2 @xl:flex @xl:flex-wrap @xl:gap-x-6">
            {STAFF_LANGUAGES.map((name) => (
              <label key={name} className="flex min-h-8 items-center gap-2 text-sm">
                <input type="checkbox" name="languages" value={name} defaultChecked={spoken.includes(name)} className="size-4 accent-primary" />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" size="lg" className="@xl:min-w-32" disabled={busy}>Save</Button>
      </div>
      <FormError text={error} />
    </form>
  );
}
