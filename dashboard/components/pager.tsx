"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Cuts a list into pages. If rows disappear, she never ends up on an empty page. */
export function usePages<T>(rows: T[] | undefined, size: number, start = 0) {
  const [wanted, setPage] = useState(start);
  const total = rows?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(wanted, pages - 1);
  return { shown: rows?.slice(page * size, (page + 1) * size), page, pages, total, size, setPage };
}

/** Hidden while everything fits on one page. */
export function Pager({ page, pages, total, size, setPage }: Omit<ReturnType<typeof usePages>, "shown">) {
  if (pages < 2) return null;
  // First, last, and the neighbours of the current page. A gap becomes three dots.
  const near = Array.from({ length: pages }, (_, i) => i).filter((i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1);
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
      <p className="text-muted-foreground tabular-nums" aria-live="polite">{page * size + 1} to {Math.min(total, (page + 1) * size)} of {total}</p>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><CaretLeftIcon weight="bold" /></Button>
        {near.map((i, n) => (
          <span key={i} className="flex items-center gap-1">
            {n > 0 && i - near[n - 1] > 1 && <span aria-hidden className="px-1 text-muted-foreground">...</span>}
            <Button type="button" variant={i === page ? "default" : "ghost"} size="icon-sm" className="tabular-nums"
              aria-label={`Page ${i + 1}`} aria-current={i === page ? "page" : undefined} onClick={() => setPage(i)}>{i + 1}</Button>
          </span>
        ))}
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Next page" disabled={page === pages - 1} onClick={() => setPage(page + 1)}><CaretRightIcon weight="bold" /></Button>
      </div>
    </nav>
  );
}
