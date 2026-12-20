import { useCallback, useEffect, useState } from "react";
import { MAX_JOURNAL_ENTRIES } from "@/app/nav-journal";
import { useLocation, useSearchParams } from "react-router-dom";
import { HIGHLIGHT_PARAM } from "@/db/search-index";

const consumed = new Set<string>();

/** How long the flagged row stays marked before fading back to normal. */
const HIGHLIGHT_MS = 2400;

export type Highlight = {
  /** The requested record id, or null when the page was opened normally. */
  id: number | null;
  /** True while the flash is showing (false again after it fades). */
  active: boolean;
  /** Attach to the matching row: scrolls it into view once, on mount. */
  ref: (el: HTMLElement | null) => void;
  /** Classes for the row: a ring that fades out rather than snapping off. */
  className: (rowId: number) => string;
};

export function useHighlight(): Highlight {
  const location = useLocation();
  const [params] = useSearchParams();
  const raw = params.get(HIGHLIGHT_PARAM);
  const key = `${location.key}:${location.pathname}${location.search}`;
  const [active, setActive] = useState(() => !consumed.has(key) && raw !== null);
  const id = active && raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;

  useEffect(() => {
    if (id === null) return;
    consumed.add(key);
    if (consumed.size > MAX_JOURNAL_ENTRIES) consumed.delete(consumed.values().next().value!);
    const timer = window.setTimeout(() => setActive(false), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [id, key]);

  const ref = useCallback((el: HTMLElement | null) => {
    // `block: "center"` rather than "nearest": a row already just inside the
    // viewport edge would otherwise not move at all, and the user would be left
    // hunting for what flashed.
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  // A background tint rather than a ring: the flagged element is as often a
  // <tr> as a card, and box-shadow rings render inconsistently on table rows.
  // The tint is unmistakable on arrival and dissolves on the linger clock —
  // the one place in the motion system where a slow fade is the point.
  const className = useCallback(
    (rowId: number) =>
      id === rowId
        ? `transition-colors duration-[var(--motion-linger)] ${active ? "bg-primary/10" : "bg-transparent"}`
        : "",
    [id, active],
  );

  return { id, active, ref, className };
}
