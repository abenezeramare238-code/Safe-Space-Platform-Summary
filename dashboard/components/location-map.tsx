"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const KINDS = { m: "Map", k: "Satellite" } as const;

/** Google's own map page in a frame, so no key is needed. Google sees the place, but not the case or who asks. */
export function LocationMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  const [kind, setKind] = useState<keyof typeof KINDS>("m");
  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Kind of map" className="flex w-fit rounded-xl bg-muted p-1 text-sm">
        {Object.entries(KINDS).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key as keyof typeof KINDS)}
            className={cn("min-h-9 rounded-lg px-4 font-medium text-muted-foreground focus-visible:outline-2", kind === key && "bg-card font-semibold text-foreground shadow-sm")}>
            {label}
          </button>
        ))}
      </div>
      <iframe
        key={kind} title="Map of the place she sent" referrerPolicy="no-referrer"
        src={`https://www.google.com/maps?q=${latitude},${longitude}&z=15&t=${kind}&hl=en&output=embed`}
        className="h-80 w-full rounded-2xl border-0 bg-muted"
      />
    </div>
  );
}
