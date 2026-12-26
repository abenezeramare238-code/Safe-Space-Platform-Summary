"use client";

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
  text ? <p role="alert" className="text-sm font-medium text-destructive">{text}</p> : null;
