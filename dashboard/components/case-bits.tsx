import { HourglassHighIcon, SirenIcon } from "@phosphor-icons/react/ssr";
import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<Status, string> = {
  New: "bg-primary text-primary-foreground",
  Accepted: "bg-accent text-accent-foreground",
  "In progress": "border-primary bg-card text-foreground",
  Referred: "border-input bg-card text-foreground",
  Closed: "border-dashed border-input bg-transparent text-muted-foreground",
};

export const StatusBadge = ({ status }: { status: Status }) => (
  <Badge className={cn("px-2.5 py-1", STYLES[status])}>{status}</Badge>
);

export const WaitingBadge = () => (
  <Badge variant="outline" className="border-foreground px-2.5 py-1 text-foreground"><HourglassHighIcon weight="fill" /> Waiting too long</Badge>
);

export const EmergencyBadge = () => (
  <Badge className="bg-destructive px-2.5 py-1 text-white">
    <SirenIcon weight="fill" /> Emergency
  </Badge>
);
