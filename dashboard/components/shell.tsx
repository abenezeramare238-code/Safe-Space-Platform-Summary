"use client";

import {
  BookOpenTextIcon, ChartBarIcon, FolderLockIcon, FoldersIcon, GearSixIcon, KeyIcon, QuestionIcon,
  SignOutIcon, SpeakerHighIcon, UserIcon, UsersThreeIcon, type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitch } from "@/components/theme-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAlerts } from "@/lib/alerts";
import { useSession } from "@/lib/session";
import { siren } from "@/lib/siren";
import type { Me } from "@/lib/types";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; short?: string; icon: Icon; badge?: number };

const ADMIN_LINKS: Item[] = [
  { href: "/admin", label: "Overview", icon: ChartBarIcon },
  { href: "/admin/partners", label: "Caseworkers", short: "Staff", icon: UsersThreeIcon },
  { href: "/admin/faqs", label: "Questions", short: "FAQs", icon: QuestionIcon },
  { href: "/admin/knowledge", label: "Knowledge base", short: "Law", icon: BookOpenTextIcon },
  { href: "/admin/settings", label: "Settings", icon: GearSixIcon },
];

/** A side menu on a computer, a bar at the bottom on a phone. */
function Menu({ items, at }: { items: Item[]; at: number }) {
  return (
    <nav aria-label="Main" className="menu" style={{ "--at": at, "--count": items.length } as React.CSSProperties}>
      <span aria-hidden className="menu-pill" />
      {items.map(({ href, label, short, icon: Icon, badge }, i) => (
        <Link key={href} href={href} aria-label={label} aria-current={i === at ? "page" : undefined}
          className={cn("menu-link text-sm font-medium text-muted-foreground", i === at && "font-bold text-accent-foreground")}>
          <Icon weight={i === at ? "fill" : "regular"} className="size-6 shrink-0 lg:size-5" />
          <span className={cn("truncate", short && "max-lg:hidden")}>{label}</span>
          {short && <span className="lg:hidden">{short}</span>}
          {!!badge && <Badge className="ml-auto tabular-nums" aria-label={`${badge} new`}>{badge}</Badge>}
        </Link>
      ))}
    </nav>
  );
}

export function PartnerStatus() {
  const { live, reachable } = useAlerts();
  return (
    <div className="px-3 text-xs text-muted-foreground max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:justify-between max-lg:gap-x-4">
      <p className="flex items-center gap-2" role="status">
        <span className={cn("size-2 rounded-full", live ? "bg-primary" : reachable ? "border-2 border-primary" : "bg-foreground")} />
        {live ? "Alerts are live" : reachable ? "Checking for alerts every few seconds" : "No connection. Alerts cannot arrive."}
      </p>
      <Button variant="link" size="sm" className="h-9 p-0 text-xs has-[>svg]:px-0" onClick={() => void siren.test()}>
        <SpeakerHighIcon /> Test the alarm sound
      </Button>
    </div>
  );
}

export function PartnerLinks() {
  const { summary } = useAlerts();
  return <Menu at={0} items={[
    { href: "/cases", label: "Cases", icon: FoldersIcon, badge: summary?.my_new },
    { href: "/profile", label: "Profile", icon: UserIcon },
    { href: "/change-password", label: "Password", icon: KeyIcon },
  ]} />;
}

export function AdminLinks() {
  const path = usePathname();
  return <Menu items={ADMIN_LINKS} at={Math.max(0, ADMIN_LINKS.findIndex((l) => l.href === path))} />;
}

export function Shell({ me, links, status, children }: {
  me: Me; links: React.ReactNode; status?: React.ReactNode; children: React.ReactNode;
}) {
  const { signOut, brand } = useSession();
  return (
    <div className="mx-auto max-w-[88rem] max-lg:pb-28 lg:grid lg:min-h-svh lg:grid-cols-[16.5rem_1fr]">
      <aside className="flex flex-col gap-3 p-3 lg:sticky lg:top-4 lg:m-4 lg:mr-0 lg:h-[calc(100svh-2rem)] lg:gap-5 lg:rounded-3xl lg:border lg:bg-card lg:p-4 lg:shadow-[0_6px_24px_var(--glow)]">
        <div className="flex items-center gap-2.5 lg:px-2">
          <FolderLockIcon weight="duotone" className="size-8 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="leading-tight font-bold break-words">{brand.platform_name}</p>
            <p className="truncate text-xs text-muted-foreground lg:hidden">{me.name}</p>
          </div>
          <ThemeSwitch />
          {me.role === "admin" && (
            <Button asChild variant="outline" size="icon" className="lg:hidden"><Link href="/change-password" aria-label="Password"><KeyIcon /></Link></Button>
          )}
          <Button variant="outline" size="icon" className="lg:hidden" aria-label="Sign out" onClick={signOut}><SignOutIcon /></Button>
        </div>
        {links}
        <div className="lg:mt-auto lg:space-y-3">
          {status}
          <div className="hidden min-w-0 border-t px-3 pt-3 text-sm lg:block">
            <p className="truncate font-semibold">{me.name}</p>
            <p className="truncate text-xs text-muted-foreground">{me.organization_name ?? "Administrator"}</p>
          </div>
          <div className="hidden gap-1 lg:flex">
            {me.role === "admin" && <Button asChild variant="ghost" size="sm"><Link href="/change-password"><KeyIcon /> Password</Link></Button>}
            <Button variant="ghost" size="sm" onClick={signOut}><SignOutIcon /> Sign out</Button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-4 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

export function PageTitle({ title, description, small = false, children }: {
  title: string; description?: string; small?: boolean; children?: React.ReactNode;
}) {
  const Heading = small ? "h2" : "h1";
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-2xl">
        <Heading className={cn("font-bold tracking-tight", small ? "text-xl" : "text-3xl")}>{title}</Heading>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
