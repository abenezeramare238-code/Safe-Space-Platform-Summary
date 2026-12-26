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
import { homeFor, useSession } from "@/lib/session";
import type { Me } from "@/lib/types";

export default function ChangePassword() {
  const { me, unreachable, setMe, signOut } = useSession();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (me === null) router.replace("/login"); }, [me, router]);
  if (!me) return <Loading unreachable={unreachable} />;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("new_password") !== form.get("again")) return setError("The two new passwords are different.");
    setBusy(true);
    setError(null);
    try {
      const user = await api<Me>("/auth/change-password", "POST", {
        current_password: form.get("current_password"), new_password: form.get("new_password"),
      });
      setMe(user);
      toast.success("Password changed");
      router.replace(homeFor(user));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Choose your password"
      description={me.must_change_password
        ? "Your administrator knows the temporary password, so replace it before you open any case."
        : "You will be signed out on your other devices."}
    >
      <form method="post" onSubmit={submit} className="grid gap-4">
        <Field label={me.must_change_password ? "Temporary password" : "Current password"}>
          {(id) => <Input id={id} name="current_password" type="password" autoComplete="current-password" required />}
        </Field>
        <Field label="New password" hint="At least 10 characters.">
          {(id) => <Input id={id} name="new_password" type="password" autoComplete="new-password" minLength={10} required />}
        </Field>
        <Field label="New password again">
          {(id) => <Input id={id} name="again" type="password" autoComplete="new-password" minLength={10} required />}
        </Field>
        <FormError text={error} />
        <Button type="submit" size="lg" disabled={busy}>Save password</Button>
        <Button type="button" variant="ghost" onClick={() => me.must_change_password ? signOut() : router.back()}>
          {me.must_change_password ? "Sign out" : "Cancel"}
        </Button>
      </form>
    </AuthCard>
  );
}
