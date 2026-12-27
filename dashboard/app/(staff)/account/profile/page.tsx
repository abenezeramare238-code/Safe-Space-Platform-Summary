"use client";

import { UserIcon } from "@phosphor-icons/react";
import { ProfileForm } from "@/components/profile-form";
import { PageTitle } from "@/components/shell";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/lib/session";

export default function ProfilePage() {
  const { me } = useSession();
  return (
    <>
      <PageTitle icon={UserIcon} title="Profile" description="Your coworkers see your name. Your administrator sees everything here." />
      <Card><CardContent>{me && <ProfileForm me={me} />}</CardContent></Card>
    </>
  );
}
