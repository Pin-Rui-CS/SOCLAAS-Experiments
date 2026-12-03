"use client";

import { useEffect, useRef, useState } from "react";

export type MoreMenuEntry =
  | { kind: "action"; label: string; onSelect: () => void }
  | { kind: "link"; label: string; href: string };

/**
 * The forecast header's secondary actions, folded into one "⋯" button on
 * phones, where a row of six buttons would wrap into four lines.
 */
export function MoreMenu({ entries }: { entries: MoreMenuEntry[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Close on a tap outside or Escape, as menus do.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) =>
      root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (entries.length === 0) return null;

  return (
    <div ref={root} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        style={{
          minWidth: 36,
          height: 32,
          padding: "0 8px",
          borderRadius: 6,
          border: "1px solid var(--border)",
          background: open ? "var(--bg-active)" : "var(--bg-raised)",
          color: "var(--text-muted)",
          fontSize: 16,
          lineHeight: 1,
          cursor: "pointer",
        }}
      >
        ⋯
      </button>
      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 6px)",
            zIndex: 20,
            minWidth: 200,
            background: "var(--bg-raised)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            boxShadow: "0 6px 24px rgba(0,0,0,0.14)",
            padding: 4,
          }}
        >
          {entries.map((entry) =>
            entry.kind === "link" ? (
              <a
                key={entry.label}
                role="menuitem"
                className="lib-menu-item"
                href={entry.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                style={item}
              >
                {entry.label} ↗
              </a>
            ) : (
              <button
                key={entry.label}
                type="button"
                role="menuitem"
                className="lib-menu-item"
                onClick={() => {
                  setOpen(false);
                  entry.onSelect();
                }}
                style={{ ...item, width: "100%", border: "none", background: "transparent", textAlign: "left", cursor: "pointer" }}
              >
                {entry.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

const item = {
  display: "block",
  padding: "10px 12px",
  borderRadius: 6,
  fontSize: 14,
  color: "var(--text)",
  textDecoration: "none",
} as const;
