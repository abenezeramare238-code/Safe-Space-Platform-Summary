"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

export function ThemeSwitch() {
  function flip() {
    const page = document.documentElement;
    page.dataset.theme = page.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", page.dataset.theme); } catch { /* the choice lasts until the page closes */ }
  }
  return (
    <Button type="button" variant="outline" size="icon-sm" className="rounded-full border-border" aria-label="Change light or dark" onClick={flip}>
      <MoonIcon className="dark:hidden" /><SunIcon className="hidden dark:block" />
    </Button>
  );
}
