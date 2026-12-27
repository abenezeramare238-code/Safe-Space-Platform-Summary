"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { PartnerBell } from "@/components/announcements";
import { EmergencyBanner } from "@/components/emergency-banner";
import { Loading } from "@/components/loading";
import { AdminLinks, PartnerLinks, PartnerStatus, Shell } from "@/components/shell";
import { AlertsProvider } from "@/lib/alerts";
import { homeFor, useSession } from "@/lib/session";

/** Sends people to the right place. The API makes the real access decision on every request. */
export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const { me, unreachable } = useSession();
  const router = useRouter();
  const path = usePathname();
  // Both roles have a password page. Only caseworkers have a profile.
  const mine = me?.role === "admin" ? path.startsWith("/admin") || path === "/account/password" : !path.startsWith("/admin");
  const allowed = !!me && !me.must_change_password && (me.role === "admin" || me.profile_completed) && mine;

  useEffect(() => {
    if (me !== undefined && !allowed) router.replace(me ? homeFor(me) : "/login");
  }, [me, allowed, router]);

  if (!me || !allowed) return <Loading unreachable={unreachable} />;
  if (me.role === "admin") return <Shell me={me} links={<AdminLinks />}>{children}</Shell>;
  return (
    <AlertsProvider>
      <EmergencyBanner />
      <Shell me={me} bell={<PartnerBell />} links={<PartnerLinks />} status={<PartnerStatus />}>{children}</Shell>
    </AlertsProvider>
  );
}
