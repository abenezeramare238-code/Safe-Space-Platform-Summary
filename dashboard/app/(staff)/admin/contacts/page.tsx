"use client";

import { ResourcePage } from "@/components/resource-page";
import { Badge } from "@/components/ui/badge";
import type { Contact, Organization } from "@/lib/types";
import { useData } from "@/lib/use-data";

export default function Contacts() {
  const { data: organizations } = useData<Organization[]>("/admin/organizations");
  const names = new Map(organizations?.map((o) => [o.id, o.name]));
  return (
    <ResourcePage<Contact>
      path="/admin/contacts" title="Contacts" noun="Contact" empty="No contacts yet. The app needs at least one phone for emergency SMS."
      description="Phones save these the next time they are online. Call every number yourself before you turn it on."
      fields={[
        { name: "organization_id", label: "Organization", kind: "choice", options: organizations?.map((o) => [o.id, o.name]) },
        { name: "label", label: "Name shown in the app", kind: "text", maxLength: 160 },
        { name: "phone", label: "Phone", kind: "text", optional: true, hint: "With country code, for example +251..." },
        { name: "telegram", label: "Telegram username", kind: "text", optional: true },
        { name: "is_emergency_sms", label: "Receives emergency SMS", kind: "switch", hint: "Used when her phone has no internet. Must be a mobile that someone watches." },
        { name: "is_active", label: "Shown in the app", kind: "switch" },
      ]}
      blank={{ organization_id: "", label: "", phone: "", telegram: "", is_emergency_sms: false, is_active: true }}
      nameOf={(c) => c.label}
      columns={[
        { label: "Name", cell: (c) => <><span className="font-medium">{c.label}</span><br /><span className="text-muted-foreground">{names.get(c.organization_id)}</span></> },
        { label: "Phone", cell: (c) => c.phone ?? "None" },
        { label: "Telegram", cell: (c) => c.telegram ?? "None" },
        { label: "Use", cell: (c) => (
          <span className="flex flex-wrap gap-1.5">
            {c.is_emergency_sms && <Badge variant="outline" className="border-destructive text-destructive">Emergency SMS</Badge>}
            <Badge variant="secondary">{c.is_active ? "Shown" : "Hidden"}</Badge>
          </span>
        ) },
      ]}
    />
  );
}
