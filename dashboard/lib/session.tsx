"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, SIGNED_OUT } from "@/lib/api";
import type { Me } from "@/lib/types";

interface Session {
  /** undefined while loading, null when signed out */
  me: Me | null | undefined;
  unreachable: boolean;
  setMe: (me: Me | null) => void;
  signOut: () => Promise<void>;
}

const Context = createContext<Session | null>(null);

export const homeFor = (me: Me) =>
  me.must_change_password ? "/change-password" : me.role === "admin" ? "/admin" : "/cases";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    const signedOut = () => setMe(null);
    window.addEventListener(SIGNED_OUT, signedOut);
    let timer: ReturnType<typeof setTimeout>;
    const load = () =>
      api<Me>("/auth/me").then(
        (user) => { setUnreachable(false); setMe(user); },
        (error) => {
          if (error instanceof ApiError && error.status === 401) return setMe(null);
          // A server hiccup is not a sign-out. Keep trying.
          setUnreachable(true);
          timer = setTimeout(load, 4000);
        },
      );
    void load();
    return () => { clearTimeout(timer); window.removeEventListener(SIGNED_OUT, signedOut); };
  }, []);

  const signOut = useCallback(async () => {
    await api("/auth/logout", "POST").catch(() => undefined);
    setMe(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo(() => ({ me, unreachable, setMe, signOut }), [me, unreachable, signOut]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession(): Session {
  const value = useContext(Context);
  if (!value) throw new Error("useSession needs SessionProvider");
  return value;
}
