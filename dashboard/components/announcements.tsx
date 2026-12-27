"use client";

import { EnvelopeOpenIcon, EnvelopeSimpleIcon, MegaphoneIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Bell, type Notice } from "@/components/top-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useAlerts } from "@/lib/alerts";
import { ago, formatTime } from "@/lib/time";

/** A caseworker's bell. New announcements open by themselves, one after the other. */
export function PartnerBell() {
  const { announcements, markRead, emergencies, summary } = useAlerts();
  const [chosen, setChosen] = useState<string | null>(null);
  const [later, setLater] = useState<string[]>([]);
  const unread = announcements.filter((a) => !a.read_at);
  // Never in front of an alarm: that button must stay free.
  const shown = emergencies.length ? undefined
    : announcements.find((a) => a.id === chosen) ?? unread.findLast((a) => !later.includes(a.id));
  const close = () => { if (shown) setLater((ids) => [...ids, shown.id]); setChosen(null); };

  const notices: Notice[] = [
    ...(emergencies.length ? [{ text: `Emergency alerts nobody has answered: ${emergencies.length}`, href: "/cases?view=unassigned", emergency: true }] : []),
    ...(summary?.my_new ? [{ text: `New cases for you: ${summary.my_new}`, href: "/cases" }] : []),
    ...(summary?.unassigned ? [{ text: `Cases with no caseworker: ${summary.unassigned}`, href: "/cases?view=unassigned" }] : []),
  ];
  return (
    <>
      <Bell notices={notices} count={unread.length}>
        {announcements.length > 0 && (
          <>
            <p className="px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground">Announcements</p>
            {announcements.slice(0, 20).map((a) => (
              <DropdownMenuItem key={a.id} onSelect={() => setChosen(a.id)}>
                {a.read_at ? <EnvelopeOpenIcon /> : <EnvelopeSimpleIcon weight="fill" className="text-primary" />}
                <span className="min-w-0 flex-1">
                  <span className={a.read_at ? "block truncate" : "block truncate font-semibold"}>{a.title}{!a.read_at && <span className="sr-only"> (new)</span>}</span>
                  <span className="block text-xs text-muted-foreground">{ago(a.created_at)}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </>
        )}
      </Bell>
      <Dialog open={!!shown} onOpenChange={(open) => { if (!open) close(); }}>
        {shown && (
          // Focus stays off the button, so that a key pressed while typing cannot confirm it.
          <DialogContent tabIndex={-1} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus(); }}>
            <DialogHeader>
              <DialogTitle className="flex items-start gap-3 pr-6 text-left text-lg leading-snug"><MegaphoneIcon weight="fill" className="mt-0.5 size-6 shrink-0 text-primary" /><span className="min-w-0 break-words">{shown.title}</span></DialogTitle>
              <DialogDescription className="text-left">From your administrator, {formatTime(shown.created_at)}</DialogDescription>
            </DialogHeader>
            <p className="max-h-[50svh] overflow-y-auto break-words whitespace-pre-wrap">{shown.text}</p>
            <DialogFooter>
              {shown.read_at
                ? <Button variant="outline" onClick={close}>Close</Button>
                : <><Button variant="outline" onClick={close}>Later</Button><Button onClick={() => { void markRead(shown.id); setChosen(null); }}>I have read it</Button></>}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
