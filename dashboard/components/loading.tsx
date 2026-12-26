import { CircleNotchIcon } from "@phosphor-icons/react/ssr";

export function Loading({ unreachable = false }: { unreachable?: boolean }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 text-muted-foreground" role="status">
      <CircleNotchIcon className="size-6 animate-spin" />
      <p className="text-sm">{unreachable ? "The server is not answering. Trying again." : "Loading"}</p>
    </div>
  );
}
