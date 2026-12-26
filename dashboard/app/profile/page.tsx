"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AuthCard } from "@/components/auth-card";
import { Field, FormError } from "@/components/field";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { STAFF_LANGUAGES, type Me } from "@/lib/types";

/** Every caseworker fills in their own information. Until then, no cases open. */
export default function Profile() {
  const router = useRouter();
  const { me, unreachable, setMe, signOut } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allowed = me?.role === "partner" && !me.must_change_password;

  useEffect(() => { if (me !== undefined && !allowed) router.replace("/"); }, [me, allowed, router]);
  if (!me || !allowed) return <Loading unreachable={unreachable} />;
  const first = !me.profile_completed;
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
      router.replace("/cases");
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <AuthCard title={first ? "Tell us about you" : "Your profile"}
      description={first ? "Fill this in to start receiving cases. You can change it later." : "Your coworkers see your name. Your administrator sees everything here."}>
      <form method="post" onSubmit={submit} className="grid gap-4">
        <Field label="Full name">{(id) => <Input id={id} name="name" defaultValue={first ? "" : me.name} required minLength={2} maxLength={160} autoComplete="name" />}</Field>
        <Field label="Phone">{(id) => <Input id={id} name="phone" type="tel" defaultValue={me.phone ?? ""} required maxLength={29} autoComplete="tel" />}</Field>
        <Field label="Your role" hint="For example social worker, lawyer or faith leader.">
          {(id) => <Input id={id} name="job_title" defaultValue={me.job_title ?? ""} required maxLength={120} />}
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Languages you can work in</legend>
          <div className="grid grid-cols-2 gap-2">
            {STAFF_LANGUAGES.map((name) => (
              <label key={name} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="languages" value={name} defaultChecked={spoken.includes(name)} className="size-4 accent-primary" />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <FormError text={error} />
        <Button type="submit" size="lg" disabled={busy}>Save</Button>
        <Button type="button" variant="ghost" onClick={() => (first ? signOut() : router.back())}>{first ? "Sign out" : "Cancel"}</Button>
      </form>
    </AuthCard>
  );
}
