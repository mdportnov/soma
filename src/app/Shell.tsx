import * as React from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { Bell, Search, Settings, SlidersHorizontal } from "lucide-react";
import { cn, isEditableTarget } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { useApp } from "@/app/AppContext";
import { NAV, type NavItem } from "@/app/nav-items";
import { useQuery } from "@/hooks/useQuery";
import { getNotificationFeedData, VACCINE_REMINDERS_EVENT } from "@/db/repos";
import { INTERESTS_EVENT, isRouteEnabled, loadInterests } from "@/lib/interests";
import {
  buildNotificationFeed,
  filterByPrefs,
  loadDismissedIds,
  loadNotificationPrefs,
  NOTIFICATION_PREFS_EVENT,
  visibleNotifications,
} from "@/lib/notifications";
import { isAiConfigured, SETUP_STATE_EVENT } from "@/lib/setup-state";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/app/CommandPalette";
import { QuickEntryProvider, useQuickEntry } from "@/components/app/QuickEntry";
import { ShortcutsDialog } from "@/components/app/ShortcutsDialog";
import { hotkeyKind } from "@/lib/quick-entry";
import { loadInterfacePrefs } from "@/lib/ui-prefs";
import { RouteErrorBoundary } from "@/components/app/RouteErrorBoundary";
import logo from "@/assets/logo.svg";
import { settingsPath } from "@/lib/settings-navigation";
import { useHistoryControls, usePageMotion } from "@/app/navigation";

/** Cap on retained per-history-entry scroll offsets (prevents unbounded growth). */
const MAX_SCROLL_ENTRIES = 50;

/**
 * Bell affordance in the chrome header: a count badge of the live in-app
 * notifications feed (medication-intake nudges + due re-tests), minus anything
 * the user dismissed. Re-fetched on every navigation so logging a med or
 * dismissing an item from the feed page reflects without a manual reload.
 */
function NotificationBell() {
  const { t } = useI18n();
  const { profileId } = useApp();
  const location = useLocation();
  // Re-run on navigation and on a live prefs change so muting a category drops
  // the badge count without a manual reload.
  const [prefsTick, setPrefsTick] = React.useState(0);
  React.useEffect(() => {
    const onChange = () => setPrefsTick((n) => n + 1);
    window.addEventListener(NOTIFICATION_PREFS_EVENT, onChange);
    window.addEventListener(VACCINE_REMINDERS_EVENT, onChange);
    return () => {
      window.removeEventListener(NOTIFICATION_PREFS_EVENT, onChange);
      window.removeEventListener(VACCINE_REMINDERS_EVENT, onChange);
    };
  }, []);
  const { data: count } = useQuery(
    async () => {
      const data = await getNotificationFeedData(profileId);
      const feed = filterByPrefs(buildNotificationFeed(data), loadNotificationPrefs());
      const items = visibleNotifications(feed, loadDismissedIds());
      return items.length;
    },
    [profileId, location.key, prefsTick],
    // Decorative badge in always-mounted chrome — a failure must not crash the app.
    { throwOnError: false },
  );

  const n = count ?? 0;
  return (
    <NavLink
      to="/notifications"
      title={t("nav.notifications")}
      aria-label={t("nav.notifications")}
      className={({ isActive }) =>
        cn(
          "press relative inline-flex size-8 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          isActive
            ? "bg-secondary text-secondary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )
      }
    >
      <Bell className="size-4" />
      {n > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
          {n > 9 ? "9+" : n}
        </span>
      )}
    </NavLink>
  );
}

let startPageApplied = false;

export function Shell() {
  return (
    <QuickEntryProvider>
      <ShellFrame />
    </QuickEntryProvider>
  );
}

function ShellFrame() {
  const { t } = useI18n();
  const quickEntry = useQuickEntry();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const location = useLocation();
  // Bumped by the per-route error boundary's Retry to re-mount the page (and so
  // re-run its queries) without a navigation.
  const [retryNonce, setRetryNonce] = React.useState(0);
  // Flag the AI-assistant nav item when no provider/key is configured yet, so the
  // user knows the section needs a one-time setup (the page links to Settings).
  // Re-checked on navigation and on the setup-state event so it clears the moment
  // a key is saved, even without navigating away.
  const [setupTick, setSetupTick] = React.useState(0);
  React.useEffect(() => {
    const onChange = () => setSetupTick((n) => n + 1);
    window.addEventListener(SETUP_STATE_EVENT, onChange);
    return () => window.removeEventListener(SETUP_STATE_EVENT, onChange);
  }, []);
  // location.key + setupTick are intended re-run triggers (the closure reads no
  // other reactive values).
  const { data: aiConfigured } = useQuery(() => isAiConfigured(), [location.key, setupTick], {
    throwOnError: false,
  });
  // Routes that own the whole main area instead of scrolling with the page:
  // the chat transcript scrolls inside itself and the composer stays pinned.
  const fillsViewport = location.pathname === "/assistant";
  // The chat keeps its thread in the query string; switching threads must not
  // re-mount (and re-animate) the whole page, only swap the transcript.
  const pageKey = fillsViewport ? location.pathname : location.key;
  const navType = useNavigationType();
  const navigate = useNavigate();
  const { canGoBack, canGoForward } = useHistoryControls();
  // Drill / back / lateral: the page's entrance keyframes are picked by this
  // attribute (index.css), so going into a record and coming out of it move in
  // opposite directions.
  const pageMotion = usePageMotion();
  const mainRef = React.useRef<HTMLElement>(null);
  const pageRef = React.useRef<HTMLDivElement>(null);
  // Per-history-entry scroll offsets, keyed by location.key (unique per entry).
  const scrollPositions = React.useRef(new Map<string, number>());
  const lastKey = React.useRef<string>(location.key);
  // Offset we still owe the entry we just landed on: on POP the page's content
  // usually mounts a tick after the route does, so the container is too short to
  // scroll at restore time. Held until the content is tall enough to honour it.
  const pendingScroll = React.useRef<number | null>(null);

  // Open on the page the user picked, once per launch and only from the
  // dashboard, so reloads and in-app navigation are never hijacked.
  React.useEffect(() => {
    if (startPageApplied) return;
    startPageApplied = true;
    const { startPage } = loadInterfacePrefs();
    if (
      location.pathname === "/" &&
      startPage !== "/" &&
      isRouteEnabled(startPage, loadInterests())
    )
      navigate(startPage, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Single keys with no modifier: W/B/S/I/M open a quick-entry form, "/" opens
  // search and "?" lists every shortcut. Never while typing, while a dialog is
  // open, or while the palette owns the keyboard.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (searchOpen || isEditableTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.shiftKey) return;
      const kind = hotkeyKind(e.key);
      if (kind) {
        e.preventDefault();
        quickEntry.open(kind);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, quickEntry]);

  // ⌘K opens search; ⌘[ / ⌘] walk history the way every macOS document app
  // does. Deliberately not ⌘← / ⌘→: those move the caret to the start/end of a
  // line inside the chat composer and every text field, and stealing them would
  // break typing. ⌘[ / ⌘] collide with nothing here (⌘⇧O and ⌘⇧H are chat-local
  // and carry Shift), and the guards keep the app from stepping out of its own
  // stack into whatever the webview had loaded before.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "k" && !e.shiftKey) {
        e.preventDefault();
        setSearchOpen((o) => !o);
        return;
      }
      // While the palette owns the keyboard, history keys belong to it.
      if (searchOpen) return;
      // ⌘[ / ⌘] must not fire while the user is editing text (the chat
      // composer, a form field): navigating away would silently discard
      // whatever they were typing.
      if (isEditableTarget(e.target)) return;
      if (key === "[" && canGoBack) {
        e.preventDefault();
        navigate(-1);
        return;
      }
      if (key === "]" && canGoForward) {
        e.preventDefault();
        navigate(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, canGoBack, canGoForward, searchOpen]);

  // Continuously record the current entry's scroll offset so it's available
  // the moment we navigate away (the page DOM is gone by the next render).
  // WKWebView scrolls the <main> container, not window — bind to it directly.
  React.useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const onScroll = () => {
      // While a restore is outstanding the container is mid-reflow and its
      // scrollTop is not the user's position — recording it would overwrite the
      // very offset we are about to restore with a 0.
      if (pendingScroll.current !== null) return;
      const positions = scrollPositions.current;
      positions.set(lastKey.current, main.scrollTop);
      // Bound the map: one entry per visited history key would otherwise grow
      // forever over a long session. Evict oldest (insertion-ordered), never the
      // entry we're actively scrolling.
      while (positions.size > MAX_SCROLL_ENTRIES) {
        const oldest = positions.keys().next().value;
        if (oldest === undefined || oldest === lastKey.current) break;
        positions.delete(oldest);
      }
    };
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll restoration: on POP (browser back/forward) restore the saved offset
  // for the entry we land on; on PUSH/REPLACE (forward to a new page) go to top.
  React.useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    lastKey.current = location.key;
    const target = navType === "POP" ? (scrollPositions.current.get(location.key) ?? 0) : 0;
    main.scrollTop = target;
    // Applied before the paint that shows the content, so the restore is never
    // visible as a jump; if the page was still empty it lands short and the
    // observer below finishes the job as the content lays out.
    pendingScroll.current = main.scrollTop < target ? target : null;
  }, [location.key, navType]);

  // Re-apply the outstanding offset while the page grows into its final height.
  // Re-created per history entry (and per retry) because the page element it
  // watches is re-mounted with the keyed wrapper.
  React.useLayoutEffect(() => {
    const main = mainRef.current;
    const page = pageRef.current;
    if (!main || !page || pendingScroll.current === null) return;
    const observer = new ResizeObserver(() => {
      const target = pendingScroll.current;
      if (target === null) return;
      main.scrollTop = target;
      // Reached (or the page turned out to be shorter than it was) — stop, so a
      // later content change or a user scroll is never yanked back.
      if (main.scrollTop >= target || main.scrollHeight <= main.clientHeight) {
        pendingScroll.current = null;
        observer.disconnect();
      }
    });
    observer.observe(page);
    return () => {
      pendingScroll.current = null;
      observer.disconnect();
    };
  }, [location.key, retryNonce]);

  // Section interests filter the sidebar. Re-read on navigation and on the live
  // INTERESTS_EVENT so a toggle on the Settings page updates the sidebar at once.
  const [interestsTick, setInterestsTick] = React.useState(0);
  React.useEffect(() => {
    const onChange = () => setInterestsTick((n) => n + 1);
    window.addEventListener(INTERESTS_EVENT, onChange);
    return () => window.removeEventListener(INTERESTS_EVENT, onChange);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- location.key/tick are intended re-run triggers
  const enabled = React.useMemo(() => loadInterests(), [location.key, interestsTick]);
  const [showAll, setShowAll] = React.useState(false);
  const isVisible = React.useCallback(
    (to: string) => showAll || isRouteEnabled(to, enabled),
    [showAll, enabled],
  );
  const hiddenCount = NAV.reduce(
    (n, item) => (item.kind === "link" && !isRouteEnabled(item.to, enabled) ? n + 1 : n),
    0,
  );
  // Drop hidden links, and any section label left with no visible links under it.
  const navItems = React.useMemo(() => {
    const out: NavItem[] = [];
    for (let i = 0; i < NAV.length; i++) {
      const item = NAV[i];
      if (item.kind === "label") {
        let hasVisible = false;
        for (let j = i + 1; j < NAV.length && NAV[j].kind !== "label"; j++) {
          const next = NAV[j];
          if (next.kind === "link" && isVisible(next.to)) {
            hasVisible = true;
            break;
          }
        }
        if (hasVisible) out.push(item);
      } else if (isVisible(item.to)) {
        out.push(item);
      }
    }
    return out;
  }, [isVisible]);

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-14 shrink-0 flex-col border-r bg-card md:w-52">
        <div className="flex shrink-0 flex-col items-center gap-2 border-b py-3 md:h-14 md:flex-row md:gap-2.5 md:px-3 lg:px-4">
          <img src={logo} alt="Soma" className="size-7 shrink-0" />
          <span className="hidden text-sm font-semibold tracking-tight md:block">Soma</span>
          <div className="flex flex-col items-center gap-0.5 md:ml-auto md:flex-row">
            <Button
              variant="ghost"
              size="iconSm"
              className="text-muted-foreground"
              onClick={() => setSearchOpen(true)}
              title={`${t("search.open")} (⌘K)`}
              aria-label={t("search.open")}
            >
              <Search className="size-4" />
            </Button>
            <NotificationBell />
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2 [@media(max-height:740px)]:gap-0 [@media(min-height:681px)_and_(max-height:740px)]:[&>a]:py-1.5 [@media(max-height:680px)]:[&>a]:py-1 [@media(max-height:740px)]:[&>span]:mt-1">
          {navItems.map((item) => {
            if (item.kind === "label") {
              return (
                <span
                  key={item.labelKey}
                  className="mt-2 hidden px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground md:block"
                >
                  {t(item.labelKey)}
                </span>
              );
            }
            const label = t(item.labelKey);
            const needsSetup = item.to === "/assistant" && aiConfigured === false;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                aria-label={label}
                title={needsSetup ? `${label} — ${t("nav.aiNeedsSetup")}` : label}
                className={({ isActive }) =>
                  cn(
                    "press flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    isActive
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                <span className="relative shrink-0">
                  <item.icon className="size-4" />
                  {needsSetup && (
                    <span className="absolute -right-1 -top-1 size-1.5 rounded-full bg-warning ring-2 ring-card" />
                  )}
                </span>
                <span className="hidden md:block">{label}</span>
                {needsSetup && (
                  <span className="ml-auto hidden rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-strong lg:inline-block">
                    {t("nav.aiNeedsSetup")}
                  </span>
                )}
              </NavLink>
            );
          })}
          {hiddenCount > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                title={showAll ? t("nav.showFewer") : t("nav.showAll")}
                className="press mt-1 flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <SlidersHorizontal className="size-4 shrink-0" />
                <span className="hidden truncate md:block">
                  {showAll ? t("nav.showFewer") : t("nav.showAll")}
                </span>
                {!showAll && (
                  <span className="ml-auto hidden rounded-full bg-muted-foreground/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none md:inline-block">
                    +{hiddenCount}
                  </span>
                )}
              </button>
              {/* When peeking at hidden sections, point to where the choice sticks. */}
              {showAll && (
                <Link
                  to={settingsPath("sections")}
                  title={t("nav.manageSections")}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground/80 transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Settings className="size-4 shrink-0" />
                  <span className="hidden md:block">{t("nav.manageSections")}</span>
                </Link>
              )}
            </>
          )}
        </nav>
        <div className="flex flex-col gap-0.5 border-t p-2">
          <NavLink
            to="/settings"
            title={t("nav.settings")}
            className={({ isActive }) =>
              cn(
                "press flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                isActive
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )
            }
          >
            <Settings className="size-4 shrink-0" />
            <span className="hidden md:block">{t("nav.settings")}</span>
          </NavLink>
        </div>
      </aside>
      <main
        ref={mainRef}
        className={cn(
          "min-w-0 flex-1 overflow-x-hidden",
          fillsViewport ? "overflow-y-hidden" : "overflow-y-auto",
        )}
      >
        {/* key on location.key re-mounts the page so each navigation starts
            clean; `page-enter` fades in the page's own root elements as they
            mount (see index.css) rather than this wrapper, which is still empty
            while the page resolves its query. Scroll restoration is handled
            imperatively on <main> above. */}
        <div
          key={`${pageKey}:${retryNonce}`}
          ref={pageRef}
          data-motion={pageMotion}
          className={cn(
            "page-enter mx-auto flex w-full min-w-0 max-w-6xl flex-col p-5 lg:p-6 xl:p-8",
            // The chat page owns the viewport: it fills the main area exactly so
            // its composer sits at the bottom edge and only the transcript
            // scrolls. Bottom padding is trimmed so the input is not left
            // floating above a band of dead space.
            fillsViewport && "h-full pb-3 lg:pb-4 xl:pb-4",
          )}
        >
          <RouteErrorBoundary
            resetKey={`${location.key}:${retryNonce}`}
            onRetry={() => setRetryNonce((n) => n + 1)}
          >
            <Outlet />
          </RouteErrorBoundary>
        </div>
      </main>
      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
