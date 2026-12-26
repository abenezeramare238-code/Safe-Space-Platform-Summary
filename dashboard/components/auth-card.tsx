import { FolderLockIcon } from "@phosphor-icons/react/ssr";
import { ThemeSwitch } from "@/components/theme-switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthCard({ title, description, children }: {
  title: string; description: string; children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-3 flex items-center justify-between">
            <FolderLockIcon weight="duotone" className="size-10 text-primary" /><ThemeSwitch />
          </div>
          <CardTitle className="text-2xl"><h1>{title}</h1></CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}
