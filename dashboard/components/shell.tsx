"use client";

import {
  BookOpenTextIcon, ChartBarIcon, ClockCounterClockwiseIcon, FoldersIcon, GearSixIcon, HospitalIcon, KeyIcon, MegaphoneIcon, QuestionIcon,
  SignOutIcon, SpeakerHighIcon, UserIcon, UsersThreeIcon, type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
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
  { href: "/admin/announcements", label: "Announcements", short: "News", icon: MegaphoneIcon },
  { href: "/admin/centers", label: "One Stop Centers", short: "Centers", icon: HospitalIcon },
  { href: "/admin/faqs", label: "Questions", short: "FAQs", icon: QuestionIcon },
  { href: "/admin/knowledge", label: "Knowledge base", short: "Law", icon: BookOpenTextIcon },
  { href: "/admin/settings", label: "Settings", icon: GearSixIcon },
];

/** A side menu on a computer, a bar at the bottom on a phone. */
function Menu({ items, at }: { items: Item[]; at: number }) {
  return (
    <nav aria-label="Main" className="menu" style={{ "--at": at, "--count": items.length } as React.CSSProperties}>
      {at >= 0 && <span aria-hidden className="menu-pill" />}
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
  const path = usePathname();
  const at = ["/overview", "/cases", "/history", "/account/profile", "/account/password"].findIndex((href) => path.startsWith(href));
  return <Menu at={at} items={[
    { href: "/overview", label: "Overview", icon: ChartBarIcon },
    { href: "/cases", label: "Cases", icon: FoldersIcon, badge: summary?.my_new },
    { href: "/history", label: "History", icon: ClockCounterClockwiseIcon },
    { href: "/account/profile", label: "Profile", icon: UserIcon },
    { href: "/account/password", label: "Password", icon: KeyIcon },
  ]} />;
}

export function AdminLinks() {
  const path = usePathname();
  return <Menu items={ADMIN_LINKS} at={ADMIN_LINKS.findIndex((l) => l.href === path)} />;
}

export function Shell({ me, links, bell, status, children }: {
  me: Me; bell?: React.ReactNode; links: React.ReactNode; status?: React.ReactNode; children: React.ReactNode;
}) {
  const { signOut, brand } = useSession();
  return (
    <div className="max-lg:pb-28 lg:grid lg:min-h-svh lg:grid-cols-[16.5rem_1fr]">
      <aside className="side flex flex-col gap-3 p-3 lg:sticky lg:top-0 lg:h-svh lg:gap-5 lg:overflow-y-auto lg:rounded-r-3xl lg:p-3 lg:pt-5 lg:shadow-[0_6px_24px_var(--shade)]">
        <div className="flex items-center gap-2 lg:gap-1.5 lg:px-1">
          <Logo className="size-8 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="leading-tight font-bold break-words">{brand.platform_name}</p>
            <p className="truncate text-xs text-muted-foreground lg:hidden">{me.name}</p>
          </div>
          {bell}
          <ThemeSwitch />
          {me.role === "admin" && (
            <Button asChild variant="outline" size="icon" className="lg:hidden"><Link href="/account/password" aria-label="Password"><KeyIcon /></Link></Button>
          )}
          <Button variant="outline" size="icon" className="lg:hidden" aria-label="Sign out" onClick={signOut}><SignOutIcon /></Button>
        </div>
        {links}
        <div className="lg:mt-auto lg:space-y-3">
          {status}
          <div className="hidden min-w-0 items-center gap-3 border-t px-2 pt-4 text-sm lg:flex">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><UserIcon weight="fill" className="size-5" /></span>
            <div className="min-w-0">
              <p className="font-semibold break-words">{me.name}</p>
              <p className="truncate text-xs text-muted-foreground">{me.organization_name ?? "Administrator"}</p>
            </div>
          </div>
          <div className="hidden gap-1 lg:flex">
            {me.role === "admin" && <Button asChild variant="ghost" size="sm"><Link href="/account/password"><KeyIcon /> Password</Link></Button>}
            <Button variant="ghost" size="sm" onClick={signOut}><SignOutIcon /> Sign out</Button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-4 lg:px-6 lg:py-5">{children}</main>
    </div>
  );
}

export function PageTitle({ icon: Icon, title, description, small = false, children }: {
  icon?: Icon; title: string; description?: string; small?: boolean; children?: React.ReactNode;
}) {
  const Heading = small ? "h2" : "h1";
  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex max-w-3xl min-w-0 flex-1 basis-60 items-center gap-4">
        {Icon && <span aria-hidden className="grid size-13 shrink-0 place-items-center rounded-2xl bg-accent text-primary max-sm:size-12"><Icon weight="fill" className="size-7 max-sm:size-6" /></span>}
        <div>
        <Heading className={cn("font-bold tracking-tight", small ? "text-xl" : "text-3xl")}>{title}</Heading>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
