"use client";

import {
  AddressBookIcon, BookOpenTextIcon, BuildingsIcon, ChartBarIcon, FolderLockIcon, FoldersIcon,
  KeyIcon, QuestionIcon, SignOutIcon, SpeakerHighIcon, UsersThreeIcon, type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAlerts } from "@/lib/alerts";
import { useSession } from "@/lib/session";
import { siren } from "@/lib/siren";
import type { Me } from "@/lib/types";
import { cn } from "@/lib/utils";

const ADMIN_LINKS: [string, string, Icon][] = [
  ["/admin", "Overview", ChartBarIcon],
  ["/admin/partners", "Caseworkers", UsersThreeIcon],
  ["/admin/organizations", "Organizations", BuildingsIcon],
  ["/admin/contacts", "Contacts", AddressBookIcon],
  ["/admin/faqs", "Questions", QuestionIcon],
  ["/admin/knowledge", "Knowledge base", BookOpenTextIcon],
];

function NavLink({ href, label, icon: Icon, active, badge }: {
  href: string; label: string; icon: Icon; active: boolean; badge?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        active && "bg-accent text-accent-foreground",
      )}
    >
      <Icon weight={active ? "fill" : "regular"} className="size-5" />
      {label}
      {!!badge && <Badge className="ml-auto tabular-nums" aria-label={`${badge} new`}>{badge}</Badge>}
    </Link>
  );
}

export function PartnerStatus() {
  const { live, reachable } = useAlerts();
  return (
    <div className="hidden px-3 text-xs text-muted-foreground md:block">
      <p className="flex items-center gap-2" role="status">
        <span className={cn("size-2 rounded-full", live ? "bg-emerald-600" : reachable ? "bg-amber-500" : "bg-destructive")} />
        {live ? "Alerts are live" : reachable ? "Checking for alerts every few seconds" : "No connection. Alerts cannot arrive."}
      </p>
      <Button variant="link" size="sm" className="mt-1 h-auto p-0 text-xs has-[>svg]:px-0" onClick={() => void siren.test()}>
        <SpeakerHighIcon /> Test the alarm sound
      </Button>
    </div>
  );
}

export function PartnerLinks() {
  const { summary } = useAlerts();
  const path = usePathname();
  return <NavLink href="/cases" label="Cases" icon={FoldersIcon} active={path.startsWith("/cases")} badge={summary?.my_new} />;
}

export function AdminLinks() {
  const path = usePathname();
  return ADMIN_LINKS.map(([href, label, icon]) => (
    <NavLink key={href} href={href} label={label} icon={icon} active={path === href} />
  ));
}

export function Shell({ me, links, status, children }: {
  me: Me; links: React.ReactNode; status?: React.ReactNode; children: React.ReactNode;
}) {
  const { signOut } = useSession();
  return (
    <div className="md:grid md:min-h-svh md:grid-cols-[15rem_1fr]">
      <aside className="flex flex-col gap-3 border-b bg-card p-3 md:sticky md:top-0 md:h-svh md:border-r md:border-b-0 md:py-5">
        <div className="flex items-center gap-2 px-3">
          <FolderLockIcon weight="duotone" className="size-6 text-primary" />
          <span className="font-semibold">Case desk</span>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto md:flex-col">{links}</nav>
        <div className="flex items-center justify-between gap-2 md:mt-auto md:block md:space-y-3">
          {status}
          <div className="min-w-0 px-3 text-sm md:border-t md:pt-3">
            <p className="truncate font-medium">{me.name}</p>
            <p className="truncate text-xs text-muted-foreground">{me.organization_name ?? "Administrator"}</p>
          </div>
          <div className="flex md:flex-col md:items-start">
            <Button asChild variant="ghost" size="sm"><Link href="/change-password"><KeyIcon /> Password</Link></Button>
            <Button variant="ghost" size="sm" onClick={signOut}><SignOutIcon /> Sign out</Button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}

export function PageTitle({ title, description, children }: {
  title: string; description?: string; children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
