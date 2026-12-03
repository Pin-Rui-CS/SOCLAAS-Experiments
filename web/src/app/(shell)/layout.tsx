import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/AppShell";
import { SIDEBAR_COOKIE } from "@/components/shell/sidebar-cookie";
import { isSignedIn } from "@/lib/session";
import { SessionProvider } from "@/lib/session-context";

export default async function ShellLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Read here so the server renders the sidebar at its remembered width.
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";

  return (
    <SessionProvider signedIn={await isSignedIn()}>
      <AppShell initialCollapsed={collapsed}>{children}</AppShell>
    </SessionProvider>
  );
}
