"use client";

import { HospitalIcon } from "@phosphor-icons/react";
import { ResourcePage } from "@/components/resource-page";
import { Badge } from "@/components/ui/badge";
import type { Center } from "@/lib/types";

export default function Centers() {
  return (
    <ResourcePage<Center> pageSize={10} icon={HospitalIcon}
      path="/admin/centers" title="One Stop Centers" noun="Center" empty="No centers yet. Add the first one, so that the app and the advisor can send women there."
      description="Treatment, counselling, police and legal help in one place. The app shows them under Nearest help, and the AI advisor gives them to women who need care. Call every number yourself first."
      fields={[
        { name: "name", label: "Name", kind: "text", maxLength: 160 },
        { name: "name_am", label: "Name in Amharic", kind: "text", maxLength: 160, optional: true, hint: "Shown when the app is in Amharic or Sidama." },
        { name: "phone", label: "Phone", kind: "text", maxLength: 30, optional: true, hint: "With country code, for example +251... Without it the app shows no Call button." },
        { name: "address", label: "Address", kind: "text", maxLength: 300 },
        { name: "address_am", label: "Address in Amharic", kind: "text", maxLength: 300, optional: true },
        { name: "coordinates", label: "Place on the map", kind: "text", maxLength: 60, optional: true, hint: "In Google Maps on a computer, right-click the building and click the two numbers to copy them. The app then shows the distance." },
        { name: "note", label: "Good to know", kind: "long", maxLength: 300, optional: true, hint: "Opening hours, which door, whom to ask for." },
        { name: "note_am", label: "Good to know, in Amharic", kind: "long", maxLength: 300, optional: true },
        { name: "is_active", label: "Shown in the app", kind: "switch" },
      ]}
      blank={{ name: "", name_am: "", phone: "", address: "", address_am: "", coordinates: "", note: "", note_am: "", is_active: true }}
      nameOf={(c) => c.name}
      columns={[
        { label: "Center", className: "whitespace-normal lg:min-w-60", cell: (c) => <><p className="font-medium">{c.name}</p>{c.name_am && <p className="mt-1 text-muted-foreground">{c.name_am}</p>}</> },
        { label: "Phone", cell: (c) => c.phone ?? <span className="text-muted-foreground">Missing</span> },
        { label: "Address", className: "whitespace-normal", cell: (c) => c.address },
        { label: "Distance", cell: (c) => (c.coordinates ? "Shown" : <span className="text-muted-foreground">No map place</span>) },
        { label: "Use", cell: (c) => <Badge variant="secondary">{c.is_active ? "Shown" : "Hidden"}</Badge> },
      ]}
    />
  );
}
