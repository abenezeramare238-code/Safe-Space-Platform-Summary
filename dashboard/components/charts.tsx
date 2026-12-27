"use client";

import type { Analytics } from "@/lib/types";
import { cn } from "@/lib/utils";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** The top of the axis: a clean number that halves cleanly. */
function roundUp(value: number): number {
  for (let size = 1; ; size *= 10) for (const top of [2, 4, 6, 10]) if (top * size >= value) return top * size;
}

const Legend = ({ items }: { items: [string, string][] }) => (
  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
    {items.map(([label, color]) => <li key={label} className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-xs" style={{ background: color }} />{label}</li>)}
  </ul>
);

const Tip = ({ title, rows, className }: { title: string; rows: [string, string, number][]; className: string }) => (
  <div aria-hidden className={cn("pointer-events-none absolute z-10 hidden w-max max-w-56 rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-[0_8px_24px_var(--shade)] group-hover:block group-focus-visible:block", className)}>
    <p className="mb-1 font-semibold">{title}</p>
    {rows.map(([label, color, value]) => (
      <p key={label} className="flex items-center gap-2"><span className="h-0.5 w-3" style={{ background: color }} /><b className="tabular-nums">{value}</b> {label}</p>
    ))}
  </div>
);

/** New reports over time. Written reports stand on the line, emergency alerts on top of them. */
export function ReportsChart({ data, weekly }: { data: Analytics["timeline"]; weekly: boolean }) {
  const top = roundUp(Math.max(0, ...data.map((t) => t.written + t.emergencies)));
  const every = Math.ceil(data.length / 7);
  const name = (start: string) => (weekly ? "Week of " : "") + day.format(new Date(start));
  return (
    <figure className="grid gap-4">
      <Legend items={[["Written reports", "var(--series-1)"], ["Emergency alerts", "var(--series-2)"]]} />
      <div className="grid grid-cols-[auto_1fr] gap-x-2 text-xs text-muted-foreground tabular-nums">
        <div aria-hidden className="relative h-48 w-6">
          {[0, 0.5, 1].map((part) => <span key={part} className="absolute right-0 translate-y-1/2" style={{ bottom: `${part * 100}%` }}>{top * part}</span>)}
        </div>
        <div className="relative h-48">
          {[0, 0.5, 1].map((part) => <span aria-hidden key={part} className="absolute inset-x-0 h-px bg-border" style={{ bottom: `${part * 100}%` }} />)}
          <div className="absolute inset-0 flex">
            {data.map((t, i) => (
              <div key={t.start} tabIndex={0} role="img" aria-label={`${name(t.start)}: ${t.written} written reports, ${t.emergencies} emergency alerts`}
                className="group relative flex h-full flex-1 flex-col items-center justify-end gap-0.5 rounded-md outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                {t.emergencies > 0 && <span className="w-[62%] max-w-6 rounded-t-[4px]" style={{ height: `calc(${(100 * t.emergencies) / top}% - 1px)`, background: "var(--series-2)" }} />}
                {t.written > 0 && <span className={cn("w-[62%] max-w-6", !t.emergencies && "rounded-t-[4px]")} style={{ height: `calc(${(100 * t.written) / top}% - 1px)`, background: "var(--series-1)" }} />}
                <Tip title={name(t.start)} rows={[["written reports", "var(--series-1)", t.written], ["emergency alerts", "var(--series-2)", t.emergencies]]}
                  className={cn("top-2", i > data.length / 2 ? "right-full mr-1" : "left-full ml-1")} />
              </div>
            ))}
          </div>
        </div>
        <span />
        <div aria-hidden className="mt-2 flex">
          {data.map((t, i) => <span key={t.start} className="relative h-4 flex-1">{i % every === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{day.format(new Date(t.start))}</span>}</span>)}
        </div>
      </div>
    </figure>
  );
}

const MOST = 7;

/** How the work is shared: open cases, then the ones that are referred or closed. */
export function CaseworkersChart({ data }: { data: Analytics["caseworkers"] }) {
  const rest = data.slice(MOST);
  const rows = rest.length > 1
    ? [...data.slice(0, MOST), { name: `${rest.length} others together`, open: rest.reduce((n, w) => n + w.open, 0), finished: rest.reduce((n, w) => n + w.finished, 0) }]
    : data;
  const most = Math.max(1, ...rows.map((w) => w.open + w.finished));
  if (!rows.length) return <p className="text-sm text-muted-foreground">No caseworker has joined yet.</p>;
  return (
    <figure className="grid gap-4">
      <Legend items={[["Open", "var(--series-1)"], ["Referred or closed", "var(--rest)"]]} />
      <ul className="grid grid-cols-[minmax(5rem,auto)_1fr_auto] items-center gap-x-4 gap-y-3 text-sm">
        {rows.map((w) => (
            <li key={w.name} className="contents">
              <span className="max-w-44 truncate" title={w.name}>{w.name}</span>
              <span tabIndex={0} role="img" aria-label={`${w.name}: ${w.open} open, ${w.finished} referred or closed`}
                className="group relative flex h-6 items-center gap-0.5 rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                {w.open > 0 && <span className={cn("h-4", !w.finished && "rounded-r-[4px]")} style={{ width: `${(100 * w.open) / most}%`, background: "var(--series-1)" }} />}
                {w.finished > 0 && <span className="h-4 rounded-r-[4px]" style={{ width: `${(100 * w.finished) / most}%`, background: "var(--rest)" }} />}
                <Tip title={w.name} rows={[["open", "var(--series-1)", w.open], ["referred or closed", "var(--rest)", w.finished]]} className="bottom-full left-1/4 mb-1" />
              </span>
              <span className="text-right font-bold tabular-nums" title="Open cases">{w.open}</span>
            </li>
        ))}
      </ul>
      <figcaption className="text-xs text-muted-foreground">The number is open cases.</figcaption>
    </figure>
  );
}
