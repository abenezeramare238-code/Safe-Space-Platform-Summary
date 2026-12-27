"use client";

import { BellIcon, CaretDownIcon, KeyIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export interface Notice { text: string; href: string; emergency?: boolean }

/** The bell lists what needs attention now. */
export function Bell({ notices, children, count = 0 }: { notices: Notice[]; children?: React.ReactNode; count?: number }) {
  const total = notices.length + count;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative rounded-full" aria-label={total ? `Notifications: ${total}` : "Notifications: nothing new"}>
          <BellIcon className="size-6" />
          {total > 0 && (
            <span className={cn("absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-[var(--sky-1)]", notices.some((n) => n.emergency) ? "bg-destructive" : "bg-primary")} />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-[70svh] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto" collisionPadding={12}>
        {notices.map((n) => <DropdownMenuItem key={n.text} asChild><Link href={n.href}>{n.text}</Link></DropdownMenuItem>)}
        {!notices.length && !children && <p className="px-3 py-3 text-muted-foreground">Nothing needs attention now.</p>}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The circle opens the account menu. Caseworkers have their bell beside the menu, on every page. */
export function TopActions({ notices }: { notices?: Notice[] }) {
  const { me, signOut } = useSession();
  if (!me) return null;
  const initials = me.name.split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]).join("").toUpperCase();
  return (
    <div className="flex items-center gap-2">
      {notices && <Bell notices={notices} />}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="rounded-full px-1.5 max-lg:hidden has-[>svg]:px-1.5" aria-label="Your account">
            <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{initials}</span>
            <CaretDownIcon weight="bold" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <div className="px-3 py-2">
            <p className="font-semibold break-words">{me.name}</p>
            <p className="text-xs break-all text-muted-foreground">{me.email}</p>
          </div>
          {me.role === "partner" && <DropdownMenuItem asChild><Link href="/account/profile"><UserIcon /> Profile</Link></DropdownMenuItem>}
          <DropdownMenuItem asChild><Link href="/account/password"><KeyIcon /> Password</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void signOut()}><SignOutIcon /> Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
