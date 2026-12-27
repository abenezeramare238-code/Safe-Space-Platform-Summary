import type { Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TINTS = {
  green: "bg-[var(--tint-green)] text-[var(--ink-green)]",
  blue: "bg-[var(--tint-blue)] text-[var(--ink-blue)]",
  purple: "bg-[var(--tint-purple)] text-[var(--ink-purple)]",
  orange: "bg-[var(--tint-orange)] text-[var(--ink-orange)]",
  // Only for emergencies.
  red: "bg-destructive/12 text-destructive dark:bg-destructive dark:text-white",
};

/** One number with a round coloured icon. `attention` marks a number that should be zero. */
export function StatCard({ icon: Icon, tint, value, label, attention, href }: {
  icon: Icon; tint: keyof typeof TINTS; value: number | string; label: string; attention?: boolean; href?: string;
}) {
  const inside = (
    <>
      <span aria-hidden className={cn("grid size-13 shrink-0 place-items-center rounded-full", TINTS[tint])}><Icon weight="fill" className="size-7" /></span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-2xl leading-8 font-bold tabular-nums">
          {value}
          {attention && <span className={cn("size-2.5 rounded-full", tint === "red" ? "bg-destructive" : "bg-[var(--ink-orange)]")}><span className="sr-only">needs attention</span></span>}
        </span>
        <span className="block text-sm text-muted-foreground">{label}</span>
      </span>
    </>
  );
  const look = "flex items-center gap-4 rounded-2xl bg-card p-5 shadow-[0_4px_18px_var(--shade)]";
  return href ? <Link href={href} className={cn(look, "transition-shadow hover:shadow-[0_0_0_3px_var(--glow)]")}>{inside}</Link> : <div className={look}>{inside}</div>;
}
