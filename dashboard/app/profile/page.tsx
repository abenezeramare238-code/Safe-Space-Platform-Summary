"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthCard } from "@/components/auth-card";
import { Loading } from "@/components/loading";
import { ProfileForm } from "@/components/profile-form";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";

/** Only for a new caseworker. Until this is filled in, no cases open. Later it is under Profile in the menu. */
export default function FirstProfile() {
  const router = useRouter();
  const { me, unreachable, signOut } = useSession();
  const needed = me?.role === "partner" && !me.must_change_password && !me.profile_completed;
  useEffect(() => { if (me !== undefined && !needed) router.replace("/"); }, [me, needed, router]);
  if (!me || !needed) return <Loading unreachable={unreachable} />;
  return (
    <AuthCard title="Tell us about you" description="Fill this in to start receiving cases. You can change it later.">
      <ProfileForm me={me} />
      <Button type="button" variant="ghost" className="mt-3 w-full" onClick={signOut}>Sign out</Button>
    </AuthCard>
  );
}
