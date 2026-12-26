"use client";

import { WarningCircleIcon } from "@phosphor-icons/react";
import { useId } from "react";
import { Label } from "@/components/ui/label";

/** A label tied to its input. The child receives the id. */
export function Field({ label, hint, children }: {
  label: string; hint?: string; children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export const FormError = ({ text }: { text?: string | null }) =>
  text ? (
    <p role="alert" className="flex items-start gap-2 rounded-lg border-l-4 border-foreground bg-accent px-3 py-2.5 text-sm font-semibold text-accent-foreground">
      <WarningCircleIcon weight="fill" className="mt-px size-5 shrink-0" />{text}
    </p>
  ) : null;
