"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/loading";
import { homeFor, useSession } from "@/lib/session";

export default function Home() {
  const { me, unreachable } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (me !== undefined) router.replace(me ? homeFor(me) : "/login");
  }, [me, router]);
  return <Loading unreachable={unreachable} />;
}
