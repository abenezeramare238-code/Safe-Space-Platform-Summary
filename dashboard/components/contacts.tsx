"use client";

import { ResourcePage } from "@/components/resource-page";
import { Badge } from "@/components/ui/badge";
import type { Contact } from "@/lib/types";

export function Contacts() {
  return (
    <div className="max-w-4xl">
    <ResourcePage<Contact>
      embedded path="/admin/contacts" title="Contacts" noun="Contact" empty="No contacts yet. The app needs at least one phone for emergency SMS."
      description="Phones save these the next time they are online. Call every number yourself before you turn it on."
      fields={[
        { name: "label", label: "Name shown in the app", kind: "text", maxLength: 160 },
        { name: "phone", label: "Phone", kind: "text", optional: true, hint: "With country code, for example +251..." },
        { name: "telegram", label: "Telegram username", kind: "text", optional: true },
        { name: "is_emergency_sms", label: "Receives emergency SMS", kind: "switch", hint: "Gets her location by SMS for every emergency, with or without internet. Must be a mobile that someone watches." },
        { name: "is_active", label: "Shown in the app", kind: "switch" },
      ]}
      blank={{ label: "", phone: "", telegram: "", is_emergency_sms: false, is_active: true }}
      nameOf={(c) => c.label}
      columns={[
        { label: "Name", className: "whitespace-normal font-medium", cell: (c) => c.label },
        { label: "Phone", cell: (c) => c.phone ?? "None" },
        { label: "Telegram", cell: (c) => c.telegram ?? "None" },
        { label: "Use", cell: (c) => (
          <span className="flex flex-wrap gap-1.5">
            {c.is_emergency_sms && <Badge variant="outline" className="border-input">Emergency SMS</Badge>}
            <Badge variant="secondary">{c.is_active ? "Shown" : "Hidden"}</Badge>
          </span>
        ) },
      ]}
    />
    </div>
  );
}
