"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";

/** Load `path`, and load it again whenever `version` changes. */
export function useData<T>(path: string, version = 0) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let current = true;
    api<T>(path).then(
      (data) => current && setState({ path, data }),
      (error) => current && setState((old) => ({ path, data: old.path === path ? old.data : undefined, error: errorText(error) })),
    );
    return () => { current = false; };
  }, [path, version, turn]);

  const reload = useCallback(() => setTurn((t) => t + 1), []);
  const fresh = state.path === path;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : undefined, reload };
}
