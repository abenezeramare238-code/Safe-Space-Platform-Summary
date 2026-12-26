"use client";

import { ResourcePage } from "@/components/resource-page";
import { Badge } from "@/components/ui/badge";
import { formatTime } from "@/lib/time";
import type { Organization } from "@/lib/types";

export default function Organizations() {
  return (
    <ResourcePage<Organization>
      path="/admin/organizations" title="Organizations" noun="Organization" empty="No organizations yet."
      description="New reports go to the default organization."
      fields={[
        { name: "name", label: "Name", kind: "text", maxLength: 160 },
        { name: "is_default", label: "Receives new reports by default", kind: "switch" },
      ]}
      blank={{ name: "", is_default: false }}
      nameOf={(o) => o.name}
      columns={[
        { label: "Name", cell: (o) => <span className="font-medium">{o.name}</span> },
        { label: "New reports", cell: (o) => o.is_default ? <Badge>Default</Badge> : <span className="text-muted-foreground">No</span> },
        { label: "Added", cell: (o) => formatTime(o.created_at) },
      ]}
    />
  );
}
