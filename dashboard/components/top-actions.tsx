"use client";

import { BellIcon, CaretDownIcon, KeyIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export interface Notice { text: string; href: string; emergency?: boolean }

/** The bell lists what needs attention now. The circle opens the account menu. */
export function TopActions({ notices }: { notices: Notice[] }) {
  const { me, signOut } = useSession();
  if (!me) return null;
  const initials = me.name.split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]).join("").toUpperCase();
  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="relative rounded-full" aria-label={notices.length ? `${notices.length} things need attention` : "Nothing needs attention"}>
            <BellIcon className="size-6" />
            {notices.length > 0 && (
              <span className={cn("absolute top-2 right-2 size-2.5 rounded-full ring-2 ring-[var(--sky-1)]", notices.some((n) => n.emergency) ? "bg-destructive" : "bg-primary")} />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-72">
          {notices.map((n) => <DropdownMenuItem key={n.text} asChild><Link href={n.href}>{n.text}</Link></DropdownMenuItem>)}
          {!notices.length && <p className="px-3 py-3 text-muted-foreground">Nothing needs attention now.</p>}
        </DropdownMenuContent>
      </DropdownMenu>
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
