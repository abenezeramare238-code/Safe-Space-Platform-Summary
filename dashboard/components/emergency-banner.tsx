"use client";

import { MapPinIcon, SirenIcon, SpeakerSlashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAlerts } from "@/lib/alerts";
import { ago } from "@/lib/time";
import type { Emergency } from "@/lib/types";

function AlertRow({ alert }: { alert: Emergency }) {
  const { respond } = useAlerts();
  const [busy, setBusy] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 md:px-6">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-lg font-semibold">Emergency alert, {ago(alert.created_at)}</p>
        <p className="text-sm">
          <span className="font-mono">{alert.case_code}</span>
          {alert.latitude !== null && alert.longitude !== null ? (
            <>
              {" at "}
              <span className="font-mono">{alert.latitude.toFixed(5)}, {alert.longitude.toFixed(5)}</span>
              {alert.is_last_known && " (last known place, may be old)"}
              {alert.accuracy_m !== null && `, within about ${Math.max(1, Math.round(alert.accuracy_m))} m`}
            </>
          ) : ". Her phone could not send a location."}
        </p>
      </div>
      <div className="flex gap-2">
        {alert.map_url && (
          <Button asChild size="lg" variant="outline" className="border-white/70 bg-transparent text-white hover:bg-white/15 hover:text-white">
            <a href={alert.map_url} target="_blank" rel="noreferrer"><MapPinIcon weight="fill" /> Open map</a>
          </Button>
        )}
        <Button
          size="lg"
          className="bg-white text-destructive hover:bg-white/90"
          disabled={busy}
          onClick={async () => { setBusy(true); await respond(alert); setBusy(false); }}
        >
          I am responding
        </Button>
      </div>
    </li>
  );
}

export function EmergencyBanner() {
  const { emergencies, soundReady, enableSound } = useAlerts();
  return (
    <div className="sticky top-0 z-40">
      {emergencies.length > 0 && (
        <section role="alert" className="animate-alarm bg-destructive text-white">
          <div className="flex items-center gap-2 border-b border-white/25 px-4 py-2 text-sm font-medium md:px-6">
            <SirenIcon weight="fill" className="size-5" />
            The alarm stops for everyone when one person responds. That person takes the case.
          </div>
          <ul className="max-h-[50svh] divide-y divide-white/25 overflow-y-auto">
            {emergencies.map((alert) => <AlertRow key={alert.id} alert={alert} />)}
          </ul>
        </section>
      )}
      {!soundReady && (
        <button
          type="button"
          onClick={enableSound}
          className="flex w-full items-center justify-center gap-2 bg-foreground px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90"
        >
          <SpeakerSlashIcon weight="fill" className="size-5" />
          The browser is blocking the alarm sound. Click here to turn it on.
        </button>
      )}
    </div>
  );
}
