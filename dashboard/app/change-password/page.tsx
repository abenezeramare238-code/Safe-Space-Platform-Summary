"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthCard } from "@/components/auth-card";
import { Loading } from "@/components/loading";
import { PasswordForm } from "@/components/password-form";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";

/** Only while someone still has a temporary password. Later it is under Password in the menu. */
export default function FirstPassword() {
  const { me, unreachable, signOut } = useSession();
  const router = useRouter();
  const needed = !!me?.must_change_password;
  useEffect(() => { if (me !== undefined && !needed) router.replace("/"); }, [me, needed, router]);
  if (!me || !needed) return <Loading unreachable={unreachable} />;
  return (
    <AuthCard title="Choose your password" description="Your administrator knows the temporary password, so replace it before you open any case.">
      <PasswordForm me={me} />
      <Button type="button" variant="ghost" className="mt-3 w-full" onClick={signOut}>Sign out</Button>
    </AuthCard>
  );
}
