import type { Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** One number with a plain icon. `attention` marks a number that should be zero; `emergency` makes that mark red. */
export function StatCard({ icon: Icon, value, label, attention, emergency, href }: {
  icon: Icon; value: number | string; label: string; attention?: boolean; emergency?: boolean; href?: string;
}) {
  const inside = (
    <>
      <Icon aria-hidden className="size-9 shrink-0 text-primary" />
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-2xl leading-8 font-bold tabular-nums">
          {value}
          {attention && <span className={cn("size-2.5 rounded-full", emergency ? "bg-destructive" : "bg-primary")}><span className="sr-only">needs attention</span></span>}
        </span>
        <span className="block text-sm text-muted-foreground">{label}</span>
      </span>
    </>
  );
  const look = "flex items-center gap-4 rounded-2xl bg-card p-5 shadow-[0_4px_18px_var(--shade)]";
  return href ? <Link href={href} className={cn(look, "transition-shadow hover:shadow-[0_0_0_3px_var(--glow)]")}>{inside}</Link> : <div className={look}>{inside}</div>;
}
