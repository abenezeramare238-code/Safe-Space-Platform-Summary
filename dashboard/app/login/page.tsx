"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard } from "@/components/auth-card";
import { Field, FormError } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { homeFor, useSession } from "@/lib/session";
import type { Me } from "@/lib/types";

export default function Login() {
  const { me, setMe, brand } = useSession();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (me) router.replace(homeFor(me)); }, [me, router]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      setMe(await api<Me>("/auth/login", "POST", {
        email: form.get("email"), password: form.get("password"),
      }));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <AuthCard title={brand.platform_name} description={`${brand.tagline ? `${brand.tagline}. ` : ""}Staff sign-in, by invitation only.`}>
      <form method="post" onSubmit={submit} className="grid gap-4">
        <Field label="Email">{(id) => <Input id={id} name="email" type="email" autoComplete="username" required autoFocus />}</Field>
        <Field label="Password">{(id) => <Input id={id} name="password" type="password" autoComplete="current-password" required />}</Field>
        <FormError text={error} />
        <Button type="submit" size="lg" disabled={busy}>{busy ? "Signing in" : "Sign in"}</Button>
      </form>
    </AuthCard>
  );
}
