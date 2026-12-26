"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard } from "@/components/auth-card";
import { Field, FormError } from "@/components/field";
import { Loading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { useSession } from "@/lib/session";
import { formatTime } from "@/lib/time";
import type { Me } from "@/lib/types";

/** Opened from the invitation link. The token is after "#", so it never reaches a server log. */
export default function Invite() {
  const router = useRouter();
  const { brand, setMe } = useSession();
  const [invitation, setInvitation] = useState<{ token: string; email: string; expires_at: string | null } | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const token = location.hash.slice(1);
    api<{ email: string; expires_at: string | null }>("/auth/invitation", "POST", { token }).then(
      (found) => setInvitation({ token, ...found }),
      (e) => setInvalid(token.length < 20 ? "This link is not complete. Copy the whole link from your invitation." : errorText(e)),
    );
  }, []);

  if (invalid) {
    return (
      <AuthCard title="Invitation" description={invalid}>
        <Button variant="outline" className="w-full" onClick={() => router.replace("/login")}>Go to sign-in</Button>
      </AuthCard>
    );
  }
  if (!invitation) return <Loading />;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("again")) return setError("The two passwords are different.");
    setBusy(true);
    setError(null);
    try {
      setMe(await api<Me>("/auth/invitation/accept", "POST", { token: invitation!.token, password: form.get("password") }));
      router.replace("/profile");
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={`Join ${brand.platform_name}`}
      description={`You are invited as a caseworker. ${invitation.expires_at ? `Accept before ${formatTime(invitation.expires_at)}.` : ""}`}
    >
      <form method="post" onSubmit={submit} className="grid gap-4">
        <Field label="Email">{(id) => <Input id={id} value={invitation.email} readOnly autoComplete="username" />}</Field>
        <Field label="Choose a password" hint="At least 10 characters.">
          {(id) => <Input id={id} name="password" type="password" minLength={10} required autoFocus autoComplete="new-password" />}
        </Field>
        <Field label="Password again">
          {(id) => <Input id={id} name="again" type="password" minLength={10} required autoComplete="new-password" />}
        </Field>
        <FormError text={error} />
        <Button type="submit" size="lg" disabled={busy}>Accept invitation</Button>
      </form>
    </AuthCard>
  );
}
