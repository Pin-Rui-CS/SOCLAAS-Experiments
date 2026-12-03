"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SidebarContent } from "./Sidebar";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";

/**
 * Remember the desktop collapse in a cookie, not localStorage: the server
 * reads it (see the (shell) layout), so the very first paint already has the
 * right width instead of rendering expanded and then animating shut.
 */
function writeCollapsedCookie(value: boolean) {
  document.cookie = `${SIDEBAR_COOKIE}=${value ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Fixed left rail on desktop — collapsible to a thin strip — and an
 * off-canvas drawer under 768px.
 *
 * Which of the two applies is decided by the stylesheet (`.shell-*` in
 * globals.css), never by JavaScript. A media query is resolved before the
 * first paint; a JS width check only after hydration, so a phone would first
 * get the desktop layout and then watch the sidebar slide away.
 *
 * The shell knows nothing about any project beyond what the registry exposes;
 * it renders whatever the route puts in `children`.
 */
export function AppShell({
  children,
  initialCollapsed,
}: {
  children: React.ReactNode;
  initialCollapsed: boolean;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const pathname = usePathname();

  /** Toggle, then hand focus to the button that replaces the one just pressed. */
  const toggleSidebar = (collapse: boolean) => {
    setCollapsed(collapse);
    writeCollapsedCookie(collapse);
    requestAnimationFrame(() =>
      document.getElementById(collapse ? "sidebar-expand" : "sidebar-collapse")?.focus(),
    );
  };

  // Navigating should never leave the drawer covering the page. Adjusted
  // during render, not in an effect, so the new page never paints under it.
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setDrawerOpen(false);
  }

  // Escape closes the drawer, as any overlay should.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="shell">
      <div
        className="shell-backdrop"
        data-open={drawerOpen}
        onClick={() => setDrawerOpen(false)}
      />

      <aside className="shell-aside" data-collapsed={collapsed} data-open={drawerOpen}>
        <div className="shell-rail">
          <button
            type="button"
            id="sidebar-expand"
            onClick={() => toggleSidebar(false)}
            aria-label="Expand sidebar"
            aria-expanded={false}
            title="Expand sidebar"
            style={railButton}
          >
            »
          </button>
        </div>
        {/*
         * Hidden, not unmounted, while collapsed: the budget chip keeps its
         * polling and cached figures instead of starting over on every toggle.
         */}
        <div className="shell-sidebar-content">
          <SidebarContent
            onNavigate={() => setDrawerOpen(false)}
            onCollapse={() => toggleSidebar(true)}
          />
        </div>
      </aside>

      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div className="shell-topbar">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open project menu"
            aria-expanded={drawerOpen}
            style={{
              background: "var(--bg-raised)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              padding: "6px 10px",
              cursor: "pointer",
            }}
          >
            ☰ Projects
          </button>
        </div>

        <main style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>{children}</main>
      </div>
    </div>
  );
}

const railButton = {
  width: 30,
  height: 30,
  display: "grid",
  placeItems: "center",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  background: "var(--bg-raised)",
  color: "var(--text-muted)",
  cursor: "pointer",
  fontSize: 15,
  lineHeight: 1,
} as const;
