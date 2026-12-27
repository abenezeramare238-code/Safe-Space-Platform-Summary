import type { Icon } from "@phosphor-icons/react";
import { BellSlashIcon, CheckCircleIcon, HourglassHighIcon, WarningIcon } from "@phosphor-icons/react/ssr";
import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The heading of a card, with a small green icon before it. */
export const IconTitle = ({ icon: Icon, children }: { icon: Icon; children: React.ReactNode }) => (
  <h2 className="flex items-center gap-3 text-lg leading-tight font-semibold tracking-tight"><Icon weight="fill" className="size-6 shrink-0 text-primary" />{children}</h2>
);

const STYLES: Record<Status, string> = {
  New: "bg-primary text-primary-foreground",
  Accepted: "bg-accent text-accent-foreground",
  "In progress": "border-primary bg-card text-foreground",
  Referred: "border-input bg-card text-foreground",
  Closed: "border-dashed border-input bg-transparent text-muted-foreground",
};

export const StatusBadge = ({ status }: { status: Status }) => (
  <Badge className={cn("px-3 py-1", STYLES[status])}>{status === "Accepted" && <CheckCircleIcon weight="fill" />}{status}</Badge>
);

export const WaitingBadge = () => (
  <Badge variant="outline" className="border-foreground px-2.5 py-1 text-foreground"><HourglassHighIcon weight="fill" /> Waiting too long</Badge>
);

export const MistakeBadge = () => (
  <Badge variant="outline" className="border-input px-2.5 py-1 text-foreground"><BellSlashIcon weight="fill" /> Pressed by mistake</Badge>
);

export const EmergencyBadge = () => (
  <Badge className="bg-destructive px-3 py-1 font-semibold text-white">
    <WarningIcon weight="fill" /> Emergency
  </Badge>
);
