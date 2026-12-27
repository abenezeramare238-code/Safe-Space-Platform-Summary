"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError, errorText, loadBytes, refreshSession } from "@/lib/api";
import { siren } from "@/lib/siren";
import type { CaseDetail, Emergency, MyAnnouncement, Summary } from "@/lib/types";

interface Alerts {
  emergencies: Emergency[];
  /** Newest first, read ones included */
  announcements: MyAnnouncement[];
  markRead: (id: string) => Promise<void>;
  summary: Summary | null;
  live: boolean;
  reachable: boolean;
  soundReady: boolean;
  /** Changes whenever cases may have changed, so lists know to reload. */
  version: number;
  enableSound: () => void;
  respond: (alert: Emergency) => Promise<void>;
  changed: () => void;
}

const Context = createContext<Alerts | null>(null);
const POLL_LIVE = 15_000;
const POLL_DOWN = 4_000;

export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [announcements, setAnnouncements] = useState<MyAnnouncement[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [live, setLive] = useState(false);
  const [reachable, setReachable] = useState(true);
  const [soundReady, setSoundReady] = useState(true);
  const [version, setVersion] = useState(0);
  const newCount = useRef<number | null>(null);
  const announced = useRef(0);

  // The database is the truth. A WebSocket message only makes the page look sooner.
  const load = useCallback(async () => {
    try {
      const [open, counts, messages] = await Promise.all([
        api<Emergency[]>("/partner/emergencies"), api<Summary>("/partner/summary"),
        api<MyAnnouncement[]>("/partner/announcements"),
      ]);
      setEmergencies(open);
      setSummary(counts);
      siren.choose(counts.alarm_sound, counts.alarm_version, () => loadBytes("/partner/alarm-audio"));
      setAnnouncements(messages);
      setReachable(true);
      const before = newCount.current;
      newCount.current = counts.my_new;
      // Announce a case that arrived while the live connection was down.
      if (before !== null && counts.my_new > before && Date.now() - announced.current > 20_000) {
        toast.info("You have a new case.", { action: { label: "Open", onClick: () => router.push("/cases") } });
        setVersion((v) => v + 1);
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.status < 500)) setReachable(false);
    }
  }, [router]);

  const changed = useCallback(() => { setVersion((v) => v + 1); void load(); }, [load]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, live ? POLL_LIVE : POLL_DOWN);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [load, live]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let stopped = false;
    let wait = 1000;
    let retry: ReturnType<typeof setTimeout>;
    let ping: ReturnType<typeof setInterval>;

    const connect = () => {
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${scheme}://${location.host}/api/ws`);
      socket.onopen = () => {
        wait = 1000;
        setLive(true);
        ping = setInterval(() => socket?.readyState === 1 && socket.send("ping"), 25_000);
      };
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "pong") return;
        if (message.type === "emergency") {
          setEmergencies((list) => list.some((e) => e.id === message.alert.id) ? list : [...list, message.alert]);
        } else if (message.type === "emergency_acknowledged") {
          setEmergencies((list) => list.filter((e) => e.id !== message.id));
        } else if (message.type === "emergency_mistake") {
          setEmergencies((list) => list.filter((e) => e.id !== message.id));
          toast.info(`She pressed Emergency by mistake: ${message.case_code}`, {
            description: "The alarm has stopped. Open the case to check it and cancel it.",
            duration: 60_000,
            action: { label: "Open", onClick: () => router.push(`/cases/${message.id}`) },
          });
        } else if (message.type === "case_edited") {
          toast.info(`She changed her report: ${message.case_code}`, {
            duration: 15_000,
            action: { label: "Open", onClick: () => router.push(`/cases/${message.case_id}`) },
          });
        } else if (message.type === "case_assigned") {
          announced.current = Date.now();
          toast.info(`New case for you: ${message.case_code}`, {
            duration: 15_000,
            action: { label: "Open", onClick: () => router.push(`/cases/${message.case_id}`) },
          });
        }
        changed();
      };
      socket.onclose = async () => {
        clearInterval(ping);
        setLive(false);
        if (stopped) return;
        await refreshSession();
        if (stopped) return;
        retry = setTimeout(connect, wait);
        wait = Math.min(wait * 2, 15_000);
      };
    };
    connect();
    return () => { stopped = true; clearTimeout(retry); clearInterval(ping); socket?.close(); };
  }, [changed, router]);

  const markRead = useCallback(async (id: string) => {
    setAnnouncements((list) => list.map((a) => (a.id === id ? { ...a, read_at: a.read_at ?? new Date().toISOString() } : a)));
    // If this fails, the next look at the server shows it as unread again.
    await api(`/partner/announcements/${id}/read`, "POST").catch(() => undefined);
  }, []);

  const enableSound = useCallback(() => { void siren.unlock().then(setSoundReady); }, []);

  useEffect(() => {
    // Any click or key press on the page is enough for the browser to allow sound.
    void siren.unlock();
    const check = setTimeout(() => setSoundReady(siren.ready), 400);
    window.addEventListener("pointerdown", enableSound);
    window.addEventListener("keydown", enableSound);
    return () => {
      clearTimeout(check);
      window.removeEventListener("pointerdown", enableSound);
      window.removeEventListener("keydown", enableSound);
    };
  }, [enableSound]);

  const ringing = emergencies.length > 0;
  useEffect(() => {
    if (!ringing) return;
    siren.keep = true;
    siren.start();
    const title = document.title;
    let on = false;
    const flash = setInterval(() => { on = !on; document.title = on ? "EMERGENCY" : title; }, 1000);
    return () => { siren.keep = false; siren.stop(); clearInterval(flash); document.title = title; };
  }, [ringing]);

  const respond = useCallback(async (alert: Emergency) => {
    try {
      await api<CaseDetail>(`/partner/emergencies/${alert.id}/acknowledge`, "POST");
      setEmergencies((list) => list.filter((e) => e.id !== alert.id));
      router.push(`/cases/${alert.id}`);
    } catch (error) {
      toast.error(errorText(error));
    }
    changed();
  }, [changed, router]);

  const value = useMemo(
    () => ({ emergencies, announcements, markRead, summary, live, reachable, soundReady, version, enableSound, respond, changed }),
    [emergencies, announcements, markRead, summary, live, reachable, soundReady, version, enableSound, respond, changed],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAlerts(): Alerts {
  const value = useContext(Context);
  if (!value) throw new Error("useAlerts needs AlertsProvider");
  return value;
}
