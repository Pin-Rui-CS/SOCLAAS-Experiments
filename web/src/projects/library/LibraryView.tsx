"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSignedIn } from "@/lib/session-context";
import { fileUrl, getJson, keyOf, typeLabel } from "./api";
import { buildPipelineGraph, type SelectionTarget } from "./pipeline";
import { useCompetitions } from "./useCompetitions";
import { BentoSummary } from "./components/BentoSummary";
import { ChatPanel } from "./components/ChatPanel";
import { DiagnosticsPanel, statusCss } from "./components/Diagnostics";
import { vizPaletteCss } from "./components/DistributionCharts";
import { DownloadMenu } from "./components/DownloadMenu";
import { ForecastList } from "./components/ForecastList";
import { InspectorDrawer } from "./components/InspectorDrawer";
import { MoreMenu, type MoreMenuEntry } from "./components/MoreMenu";
import { PipelineCanvas } from "./components/PipelineCanvas";
import { TracePanel } from "./components/trace/TracePanel";
import { formatDate } from "./components/Value";
import { Notice } from "./components/ui";
import type { ForecastDetail, LibraryItem, LineageRecord } from "./types";

type CanvasMode = "pipeline" | "diagnostics" | "trace";

const MODE_STORAGE_KEY = "soclaas.library.canvasMode";
const LIST_COLLAPSE_KEY = "soclaas.library.listCollapsed";

/*
 * Phone layout: list and forecast are two screens, not two columns.
 *
 * Read from the media query rather than only styled by it, because the two
 * layouts behave differently, not just look different: on a phone nothing is
 * selected until a row is tapped, and opening a forecast is a history entry
 * the back button undoes. Matches the @media rule in the styles below.
 */
const NARROW_QUERY = "(max-width: 800px)";

function subscribeNarrow(listener: () => void) {
  const query = window.matchMedia(NARROW_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}

/** The open forecast lives in `?f=`, so a link to one opens that one. */
const FORECAST_PARAM = "f";

function readForecastParam(): string | null {
  try {
    return new URL(window.location.href).searchParams.get(FORECAST_PARAM);
  } catch {
    return null;
  }
}

function urlWithForecast(key: string | null): string {
  const url = new URL(window.location.href);
  if (key) url.searchParams.set(FORECAST_PARAM, key);
  else url.searchParams.delete(FORECAST_PARAM);
  return url.pathname + url.search + url.hash;
}

function readInitialMode(): CanvasMode {
  try {
    const v = localStorage.getItem(MODE_STORAGE_KEY);
    if (v === "pipeline" || v === "diagnostics" || v === "trace") return v;
  } catch {
    // default below
  }
  return "pipeline";
}

export default function LibraryView() {
  const [rawItems, setRawItems] = useState<LibraryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<CanvasMode>(readInitialMode);
  const [listCollapsed, setListCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LIST_COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [chatOpen, setChatOpen] = useState(false);
  const signedIn = useSignedIn();
  const narrow = useNarrow();
  /** Whether the open forecast is a history entry this page pushed. */
  const pushedEntry = useRef(false);

  const { items, pending, failed } = useCompetitions(rawItems);

  useEffect(() => {
    getJson<{ items: LibraryItem[] }>("view=list")
      .then(({ items }) => {
        setRawItems(items);
        setSelected((current) => current ?? readForecastParam());
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  // Back and forward move between the list and a forecast.
  useEffect(() => {
    const onPop = () => {
      pushedEntry.current = false;
      setSelected(readForecastParam());
      setChatOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const select = (key: string) => {
    setSelected(key);
    try {
      if (narrow) {
        // A new screen, so the back button should close it.
        window.history.pushState(null, "", urlWithForecast(key));
        pushedEntry.current = true;
      } else {
        // Same screen, different content: keep the URL shareable, not the
        // history full of every row clicked.
        window.history.replaceState(null, "", urlWithForecast(key));
      }
    } catch {
      // URL sync is a convenience; selection still works without it
    }
  };

  /** Phone only: from a forecast back to the list. */
  const backToList = () => {
    setChatOpen(false);
    if (pushedEntry.current) {
      // Undo our own entry, so the browser's back button doesn't then repeat it.
      window.history.back();
      return;
    }
    // Arrived on a shared link: there is no entry of ours to go back to.
    setSelected(null);
    try {
      window.history.replaceState(null, "", urlWithForecast(null));
    } catch {
      // ignore
    }
  };

  const chooseMode = (next: CanvasMode) => {
    setMode(next);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // per-browser convenience only
    }
  };

  const toggleList = () => {
    setListCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LIST_COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (!chatOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setChatOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen]);

  /*
   * On a wide screen something is always open — the newest forecast if none
   * was asked for. On a phone nothing is, until a row is tapped: the list is
   * the screen you land on.
   */
  const current =
    items?.find((i) => keyOf(i) === selected) ?? (narrow ? null : items?.[0] ?? null);

  return (
    <div className="lib">
      {/*
       * Stays mounted under an open forecast on phones, so going back finds
       * the search, the filters and the scroll position as they were left.
       */}
      <ForecastList
        items={items}
        selected={current ? keyOf(current) : null}
        onSelect={select}
        collapsed={listCollapsed}
        onToggleCollapse={toggleList}
        narrow={narrow}
        pendingLookups={pending}
        lookupError={failed}
        error={error}
      />

      {(!narrow || current) && (
        <main className="lib-detail" data-empty={!current}>
          {current ? (
            <ForecastWorkspace
              key={keyOf(current)}
              item={current}
              mode={mode}
              onMode={chooseMode}
              chatOpen={chatOpen}
              onToggleChat={() => setChatOpen((v) => !v)}
              narrow={narrow}
              onBack={backToList}
            />
          ) : (
            !error && (
              <div style={{ padding: 32, color: "var(--text-faint)", fontSize: 13 }}>
                {items ? "Select a forecast." : "Loading forecasts…"}
              </div>
            )
          )}
        </main>
      )}

      {/* Slide-over Discuss Drawer (occupies zero permanent width) */}
      {current && chatOpen && signedIn && (
        <>
          <div className="lib-chat-backdrop" onClick={() => setChatOpen(false)} />
          <aside className="lib-chat" aria-label="Discuss this forecast">
            <ChatPanel
              key={keyOf(current)}
              runId={current.runId}
              questionId={current.questionId}
              onClose={() => setChatOpen(false)}
            />
          </aside>
        </>
      )}

      <style>{`
        ${vizPaletteCss(".lib")}
        ${statusCss(".lib")}
        .lib { position: relative; display: flex; height: 100%; min-height: 0; background: var(--bg); }
        .lib-list {
          width: 286px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          border-right: 1px solid var(--border);
          background: var(--bg-subtle);
          min-height: 0;
          transition: width 150ms ease;
        }
        .lib-list-collapsed {
          width: 42px;
          align-items: center;
          padding-top: 12px;
        }
        .lib-row:hover { background: var(--bg-hover); }
        .lib-detail { flex: 1; min-width: 0; overflow-y: auto; }
        .lib-menu-item:hover, .lib-hover-surface:hover { background: var(--bg-hover) !important; }

        .lib-bento {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
          gap: 12px;
          align-items: stretch;
        }
        @media (max-width: 980px) {
          .lib-bento { grid-template-columns: 1fr; }
        }

        .lib-dag-surface {
          position: relative;
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 18px 18px 22px;
          background-color: var(--bg-subtle);
          background-image: radial-gradient(var(--border-strong) 0.75px, transparent 0.75px);
          background-size: 18px 18px;
          overflow: hidden;
        }
        .lib-dag-node:hover {
          border-color: var(--border-strong) !important;
          transform: translateY(-0.5px);
        }
        .lib-dag-cols-3 {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 12px;
          align-items: start;
        }

        .lib-chat {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: min(440px, 95vw);
          z-index: 46;
          border-left: 1px solid var(--border);
          box-shadow: -10px 0 32px rgba(0,0,0,0.2);
          animation: libSlideIn 160ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        .lib-chat-backdrop {
          position: fixed;
          inset: 0;
          z-index: 45;
          background: rgba(0,0,0,0.3);
          animation: libFadeIn 140ms ease;
        }

        @keyframes libSlideIn {
          from { transform: translateX(24px); opacity: 0.6; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes libFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .lib-filters { display: grid; gap: 7px; }
        .lib-filters-toggle { display: none; }

        /*
         * Phones: the list is the screen; an open forecast covers it.
         *
         * Everything that only changes how the phone layout LOOKS lives here
         * rather than behind the narrow check in script: this applies from
         * the first paint, the script only after hydration.
         */
        @media (max-width: 800px) {
          /* Server-rendered before the script knows it is on a phone. */
          .lib-detail[data-empty="true"] { display: none; }
          .lib-collapse-btn { display: none !important; }
          .lib-filters-toggle { display: block; }
          .lib-filters:not([data-open="true"]) { display: none; }
          .lib-filters-meta { font-size: 13px !important; }
          /* 16px: iOS zooms the whole page into any smaller focused field. */
          .lib-field { font-size: 16px !important; padding: 7px 10px !important; }
          .lib-list { width: 100%; border-right: none; background: var(--bg); }
          .lib-detail {
            position: absolute;
            inset: 0;
            z-index: 2;
            background: var(--bg);
            animation: libSlideIn 160ms cubic-bezier(0.16, 1, 0.3, 1);
          }
        }
        .lib-backbar {
          position: sticky;
          top: 0;
          z-index: 3;
          display: flex;
          align-items: center;
          padding: 6px 12px 6px 8px;
          background: var(--bg);
          border-bottom: 1px solid var(--border);
        }
      `}</style>
    </div>
  );
}

/* ----------------------------------------------------- Forecast Workspace */

function ForecastWorkspace({
  item,
  mode: preferredMode,
  onMode,
  chatOpen,
  onToggleChat,
  narrow,
  onBack,
}: {
  item: LibraryItem;
  mode: CanvasMode;
  onMode: (mode: CanvasMode) => void;
  chatOpen: boolean;
  onToggleChat: () => void;
  narrow: boolean;
  onBack: () => void;
}) {
  const [detail, setDetail] = useState<ForecastDetail | null>(null);
  const [researchText, setResearchText] = useState<string | null>(null);
  const [lineageRecord, setLineageRecord] = useState<LineageRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inspector, setInspector] = useState<SelectionTarget | null>(null);
  const [copiedPost, setCopiedPost] = useState(false);
  // Download and Discuss need the password; the server refuses them otherwise.
  const signedIn = useSignedIn();

  // Hydrate structured detail immediately, plus research sections & optional lineage in parallel
  useEffect(() => {
    let cancelled = false;

    getJson<ForecastDetail>(`view=forecast&run=${encodeURIComponent(item.runId)}&q=${item.questionId}`)
      .then((d) => !cancelled && setDetail(d))
      .catch((e: Error) => !cancelled && setError(e.message));

    getJson<{ text: string | null }>(fileUrl(item.runId, item.questionId, "research"))
      .then(({ text }) => !cancelled && setResearchText(text))
      .catch(() => {
        // Optional enrichment: graph still renders from ForecastDetail alone
      });

    if (item.hasLineage) {
      getJson<{ record: LineageRecord | null }>(
        `view=lineage&run=${encodeURIComponent(item.runId)}&q=${item.questionId}`,
      )
        .then(({ record }) => !cancelled && setLineageRecord(record))
        .catch(() => {
          // Optional enrichment
        });
    }

    return () => {
      cancelled = true;
    };
  }, [item.runId, item.questionId, item.hasLineage]);

  const graph = useMemo(
    () => (detail ? buildPipelineGraph(detail, researchText, lineageRecord?.lineage ?? null) : null),
    [detail, researchText, lineageRecord],
  );

  // Fall back to "pipeline" if the remembered mode is unavailable on this forecast
  const activeMode: CanvasMode =
    (preferredMode === "diagnostics" && !item.diagnostics) ||
    (preferredMode === "trace" && !item.hasLineage)
      ? "pipeline"
      : preferredMode;

  const unit = detail?.question.unit ?? item.unit;
  const competition = item.competitions?.map((c) => c.name ?? c.slug).join(", ");

  const copyPostId = () => {
    if (!item.postId) return;
    void navigator.clipboard?.writeText(String(item.postId)).then(() => {
      setCopiedPost(true);
      setTimeout(() => setCopiedPost(false), 1500);
    });
  };

  const discussButton = signedIn && (
    <button
      type="button"
      onClick={onToggleChat}
      aria-pressed={chatOpen}
      style={{
        padding: narrow ? "0 14px" : "3px 11px",
        height: narrow ? 32 : undefined,
        borderRadius: 6,
        border: "1px solid var(--accent)",
        background: chatOpen ? "var(--accent)" : "transparent",
        color: chatOpen ? "var(--accent-fg)" : "var(--accent)",
        cursor: "pointer",
        fontSize: narrow ? 14 : 12,
        fontWeight: 560,
      }}
    >
      Discuss
    </button>
  );

  // What the phone header folds behind "⋯".
  const moreEntries: MoreMenuEntry[] = [
    { kind: "action", label: "Criteria & Live", onSelect: () => setInspector({ kind: "question" }) },
    { kind: "action", label: "Files", onSelect: () => setInspector({ kind: "files" }) },
    ...(item.postId
      ? [{ kind: "link" as const, label: "Metaculus", href: `https://www.metaculus.com/questions/${item.postId}/` }]
      : []),
    ...(detail?.runUrl ? [{ kind: "link" as const, label: "GitHub", href: detail.runUrl }] : []),
  ];

  return (
    <>
    {narrow && (
      <div className="lib-backbar">
        <button
          type="button"
          onClick={onBack}
          style={{
            border: "none",
            background: "none",
            padding: "6px 8px",
            color: "var(--accent)",
            fontSize: 15,
            fontWeight: 550,
            cursor: "pointer",
          }}
        >
          ‹ Forecasts
        </button>
        {/*
         * The forecast's actions ride in this sticky bar on phones, so they
         * stay in reach while scrolling. Download last: its menu is wide and
         * opens leftward from the button, so anywhere but the right edge it
         * would run off the screen. The rest fold behind "⋯".
         */}
        <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
          {discussButton}
          <MoreMenu entries={moreEntries} />
          {signedIn && <DownloadMenu runId={item.runId} questionId={item.questionId} />}
        </span>
      </div>
    )}
    <div
      style={{
        maxWidth: activeMode === "trace" ? "none" : 1140,
        margin: "0 auto",
        padding: narrow ? "14px 16px 60px" : "18px 24px 60px",
      }}
    >
      {/* Compact Sticky-Style Header */}
      <header>
        <h1 style={{ fontSize: narrow ? 18 : 19, fontWeight: 620, letterSpacing: "-0.012em", margin: 0, lineHeight: 1.32 }}>
          {item.title}
        </h1>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "6px 8px",
            marginTop: 8,
            fontSize: 12,
            color: "var(--text-muted)",
          }}
        >
          {/* Question ID & 1-Click Copy Post ID */}
          <span style={metaPill} title="Metaculus Question ID">
            Q {item.questionId}
          </span>
          {item.postId && (
            <button
              type="button"
              onClick={copyPostId}
              className="lib-hover-surface"
              title="Click to copy Metaculus Post ID"
              style={{
                ...metaPill,
                cursor: "pointer",
                color: copiedPost ? "var(--st-pass)" : "var(--text)",
                borderColor: copiedPost ? "var(--st-pass)" : "var(--border)",
              }}
            >
              {copiedPost ? `Post ${item.postId} ✓` : `Post ${item.postId} ⧉`}
            </button>
          )}
          <span style={metaPill}>{typeLabel(item.type)}</span>
          {competition && <span>· {competition}</span>}
          <span>· {formatDate(item.runAt)}</span>
          {item.abstained ? (
            <span style={{ color: "var(--warn-text)" }}>· abstained</span>
          ) : item.submitted ? (
            <span style={{ color: "var(--st-pass)" }}>· submitted</span>
          ) : (
            <span style={{ color: "var(--warn-text)" }}>· dry run</span>
          )}

          {/* Right Quick Actions */}
          {!narrow && (
          <span style={{ marginLeft: "auto", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              onClick={() => setInspector({ kind: "question" })}
              style={actionBtn}
            >
              Criteria &amp; Live
            </button>
            <button
              type="button"
              onClick={() => setInspector({ kind: "files" })}
              style={actionBtn}
            >
              Files
            </button>
            {item.postId && (
              <a
                href={`https://www.metaculus.com/questions/${item.postId}/`}
                target="_blank"
                rel="noopener noreferrer"
                style={linkStyle}
              >
                Metaculus ↗
              </a>
            )}
            {detail?.runUrl && (
              <a href={detail.runUrl} target="_blank" rel="noopener noreferrer" style={linkStyle}>
                GitHub ↗
              </a>
            )}
            {signedIn && <DownloadMenu runId={item.runId} questionId={item.questionId} />}
            {discussButton}
          </span>
          )}
        </div>

      </header>

      {error && <Notice tone="warn">{error}</Notice>}
      {!detail && !error && (
        <div style={{ marginTop: 24, color: "var(--text-faint)", fontSize: 13 }}>Loading forecast…</div>
      )}

      {detail && graph && (
        <>
          {/* Top 2-Card Bento Summary */}
          <BentoSummary
            detail={detail}
            unit={unit}
            graph={graph}
            onSelect={setInspector}
          />

          {/* Main Canvas Mode Bar */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginTop: 18,
              marginBottom: 6,
            }}
          >
            <div
              role="tablist"
              aria-label="Workspace view"
              style={{
                display: "inline-flex",
                gap: 2,
                padding: 3,
                borderRadius: 8,
                background: "var(--bg-subtle)",
                border: "1px solid var(--border)",
              }}
            >
              <ModeButton
                active={activeMode === "pipeline"}
                onClick={() => onMode("pipeline")}
              >
                Pipeline Map
              </ModeButton>
              {item.diagnostics && (
                <ModeButton
                  active={activeMode === "diagnostics"}
                  onClick={() => onMode("diagnostics")}
                >
                  Diagnostics
                  <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 600 }}>
                    {item.diagnostics.fails > 0 && (
                      <span style={{ color: "var(--st-fail)" }}>{item.diagnostics.fails} fail</span>
                    )}
                    {item.diagnostics.fails > 0 && item.diagnostics.warns > 0 && " · "}
                    {item.diagnostics.warns > 0 && (
                      <span style={{ color: "var(--st-warn)" }}>{item.diagnostics.warns} warn</span>
                    )}
                    {!item.diagnostics.fails && !item.diagnostics.warns && (
                      <span style={{ color: "var(--st-pass)" }}>ok</span>
                    )}
                  </span>
                </ModeButton>
              )}
              {item.hasLineage && (
                <ModeButton
                  active={activeMode === "trace"}
                  onClick={() => onMode("trace")}
                >
                  Lineage Table
                </ModeButton>
              )}
            </div>
          </div>

          {/* Main Canvas Body */}
          {activeMode === "pipeline" && (
            <PipelineCanvas
              graph={graph}
              selected={inspector}
              onSelect={setInspector}
            />
          )}
          {activeMode === "diagnostics" && (
            <DiagnosticsPanel
              runId={detail.runId}
              questionId={detail.questionId}
              summary={item.diagnostics}
            />
          )}
          {activeMode === "trace" && (
            <TracePanel runId={detail.runId} questionId={detail.questionId} />
          )}

          {/* On-Demand Slide-Over Inspector Drawer */}
          {inspector && (
            <InspectorDrawer
              target={inspector}
              detail={detail}
              unit={unit}
              graph={graph}
              onSelect={setInspector}
              onClose={() => setInspector(null)}
            />
          )}
        </>
      )}
    </div>
    </>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      style={{
        padding: "4px 12px",
        borderRadius: 6,
        border: "none",
        background: active ? "var(--bg-raised)" : "transparent",
        boxShadow: active ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
        color: active ? "var(--text)" : "var(--text-muted)",
        fontSize: 12.5,
        fontWeight: active ? 600 : 460,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

const metaPill = {
  display: "inline-flex",
  alignItems: "center",
  padding: "1px 7px",
  borderRadius: 5,
  border: "1px solid var(--border)",
  background: "var(--bg-subtle)",
  fontFamily: "var(--font-mono)",
  fontSize: 11.5,
  fontVariantNumeric: "tabular-nums",
  color: "var(--text)",
} as const;

const actionBtn = {
  padding: "2px 8px",
  borderRadius: 6,
  border: "1px solid var(--border)",
  background: "var(--bg-raised)",
  color: "var(--text-muted)",
  fontSize: 12,
  cursor: "pointer",
} as const;

const linkStyle = {
  color: "var(--accent)",
  fontSize: 12,
} as const;
