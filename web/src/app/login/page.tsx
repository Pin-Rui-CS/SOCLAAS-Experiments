"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BrowseInstead, PasswordForm } from "@/components/auth/PasswordForm";
import { BROWSE_SLUG } from "@/lib/public-projects";
import { getProject } from "@/projects/registry";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

/** Only same-origin paths, so ?next= can't be used as an open redirect. */
function safeNext(next: string | null): string {
  return next?.startsWith("/") && !next.startsWith("//") ? next : "/";
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  // Say what the visitor was actually trying to open, when we can tell.
  const target = getProject(/^\/p\/([^/?]+)/.exec(next)?.[1] ?? "");
  const browse = getProject(BROWSE_SLUG);
  const goingToBrowse = target?.slug === BROWSE_SLUG;

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div
        style={{
          width: "100%",
          maxWidth: 360,
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 24,
          background: "var(--bg-raised)",
        }}
      >
        <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Sign in</h1>
        <p style={{ color: "var(--text-muted)", fontSize: 13, margin: "6px 0 20px" }}>
          {target && !goingToBrowse
            ? `${target.name} runs on a personal API quota, so it needs the password.`
            : "The password unlocks everything that spends a personal API quota: the other projects, and the library's Discuss and downloads."}
        </p>

        <PasswordForm
          onSuccess={() => {
            router.replace(next);
            router.refresh();
          }}
        />

        {browse && (
          <BrowseInstead libraryName={browse.name} libraryHref={`/p/${browse.slug}`} />
        )}
      </div>
    </div>
  );
}
