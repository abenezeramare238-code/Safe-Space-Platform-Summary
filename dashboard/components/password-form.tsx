"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Field, FormError } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { Me } from "@/lib/types";

export function PasswordForm({ me }: { me: Me }) {
  const { setMe } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const page = event.currentTarget;
    const form = new FormData(page);
    if (form.get("new_password") !== form.get("again")) return setError("The two new passwords are different.");
    setBusy(true);
    setError(null);
    try {
      const user = await api<Me>("/auth/change-password", "POST", {
        current_password: form.get("current_password"), new_password: form.get("new_password"),
      });
      page.reset();
      toast.success("Password changed");
      setMe(user);
    } catch (e) { setError(errorText(e)); }
    setBusy(false);
  }

  return (
    <form method="post" onSubmit={submit} className="@container grid gap-4">
      <div className="grid items-start gap-4 @xl:grid-cols-3">
        <Field label={me.must_change_password ? "Temporary password" : "Current password"}>
          {(id) => <Input id={id} name="current_password" type="password" autoComplete="current-password" required />}
        </Field>
        <Field label="New password" hint="At least 10 characters.">
          {(id) => <Input id={id} name="new_password" type="password" autoComplete="new-password" minLength={10} required />}
        </Field>
        <Field label="New password again">
          {(id) => <Input id={id} name="again" type="password" autoComplete="new-password" minLength={10} required />}
        </Field>
      </div>
      <FormError text={error} />
      <Button type="submit" size="lg" className="@xl:w-fit" disabled={busy}>Save password</Button>
    </form>
  );
}
