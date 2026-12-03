"use client";

import { useRouter } from "next/navigation";
import { BrowseInstead, LockIcon, PasswordForm } from "@/components/auth/PasswordForm";
import { BROWSE_SLUG } from "@/lib/public-projects";
import { getProject } from "@/projects/registry";

/**
 * A gated project's page, for a visitor without the password.
 *
 * Shown inside the shell, so the sidebar stays and the public projects are a
 * click away. Signing in refreshes the same URL, which now passes the gate and
 * renders the real project.
 */
export function LockedProject({ name }: { name: string }) {
  const router = useRouter();
  const browse = getProject(BROWSE_SLUG);

  return (
    <div style={{ height: "100%", overflowY: "auto" }}>
      <div style={{ maxWidth: 380, margin: "0 auto", padding: "12vh 24px 48px" }}>
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 24,
            background: "var(--bg-raised)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "var(--text-faint)",
              fontSize: 12,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            <LockIcon size={13} /> Password required
          </div>
          <h1 style={{ fontSize: 18, fontWeight: 600, margin: "10px 0 0", letterSpacing: "-0.01em" }}>
            {name}
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: "6px 0 20px" }}>
            This project runs on a personal API quota, so it needs the password.
          </p>

          <PasswordForm onSuccess={() => router.refresh()} />

          {browse && (
            <BrowseInstead
              libraryName={browse.name}
              libraryHref={`/p/${browse.slug}`}
              showProjects={false}
            />
          )}
        </div>
      </div>
    </div>
  );
}
