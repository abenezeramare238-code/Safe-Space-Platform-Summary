"use client";

import { KeyIcon } from "@phosphor-icons/react";
import { PasswordForm } from "@/components/password-form";
import { PageTitle } from "@/components/shell";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/lib/session";

export default function PasswordPage() {
  const { me } = useSession();
  return (
    <>
      <PageTitle icon={KeyIcon} title="Password" description="After a change you are signed out on your other devices." />
      <Card><CardContent>{me && <PasswordForm me={me} />}</CardContent></Card>
    </>
  );
}
