"use client";

import { useState } from "react";
import Link from "next/link";

/**
 * The shared-password field and button, used by /login and by the lock screen
 * a visitor sees in place of a gated project.
 *
 * It only exchanges the password for the session cookie; what happens next
 * (redirect, refresh in place) is the caller's business.
 */
export function PasswordForm({
  onSuccess,
  autoFocus = true,
}: {
  onSuccess: () => void;
  autoFocus?: boolean;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(body.error ?? "Sign in failed.");
        setBusy(false);
        return;
      }

      onSuccess();
    } catch {
      setError("Could not reach the server.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <label
        htmlFor="password"
        style={{ display: "block", fontSize: 13, marginBottom: 6 }}
      >
        Password
      </label>
      <input
        id="password"
        type="password"
        autoFocus={autoFocus}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{
          width: "100%",
          padding: "9px 11px",
          borderRadius: "var(--radius)",
          border: "1px solid var(--border-strong)",
          background: "var(--bg)",
        }}
      />

      {error && (
        <p role="alert" style={{ color: "var(--danger)", fontSize: 13, marginTop: 12, marginBottom: 0 }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || password.length === 0}
        style={{
          width: "100%",
          marginTop: 14,
          padding: "9px 12px",
          borderRadius: "var(--radius)",
          border: "none",
          background: busy ? "var(--border-strong)" : "var(--accent)",
          color: "var(--accent-fg)",
          fontWeight: 550,
          cursor: busy || !password ? "default" : "pointer",
          opacity: !busy && password.length === 0 ? 0.5 : 1,
        }}
      >
        {busy ? "Checking…" : "Sign in"}
      </button>
    </form>
  );
}

/** "Just browsing?" — the way out for a visitor who has no password. */
export function BrowseInstead({
  libraryName,
  libraryHref,
  showProjects = true,
}: {
  libraryName: string;
  libraryHref: string;
  showProjects?: boolean;
}) {
  return (
    <div
      style={{
        marginTop: 20,
        paddingTop: 16,
        borderTop: "1px solid var(--border)",
        fontSize: 13,
        color: "var(--text-muted)",
        display: "grid",
        gap: 8,
      }}
    >
      <span>
        No password?{" "}
        <Link href={libraryHref} style={{ color: "var(--accent)", fontWeight: 550 }}>
          Browse the {libraryName} →
        </Link>
      </span>
      {showProjects && (
        <Link href="/" style={{ color: "var(--text-faint)", fontSize: 12.5 }}>
          ← All projects
        </Link>
      )}
    </div>
  );
}

export function LockIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}
