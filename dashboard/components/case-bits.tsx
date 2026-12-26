import { SirenIcon } from "@phosphor-icons/react/ssr";
import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<Status, string> = {
  New: "bg-primary text-primary-foreground",
  Accepted: "bg-violet-100 text-violet-900",
  "In progress": "bg-sky-100 text-sky-900",
  Referred: "bg-amber-100 text-amber-900",
  Closed: "bg-muted text-muted-foreground",
};

export const StatusBadge = ({ status }: { status: Status }) => (
  <Badge className={cn("border-transparent", STYLES[status])}>{status}</Badge>
);

export const EmergencyBadge = () => (
  <Badge variant="outline" className="border-destructive text-destructive">
    <SirenIcon weight="fill" /> Emergency
  </Badge>
);
