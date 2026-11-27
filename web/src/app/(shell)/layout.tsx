import { AppShell } from "@/components/shell/AppShell";
import { isSignedIn } from "@/lib/session";
import { SessionProvider } from "@/lib/session-context";

export default async function ShellLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <SessionProvider signedIn={await isSignedIn()}>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
