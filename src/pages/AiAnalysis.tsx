import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  Check,
  ChevronDown,
  Copy,
  FileUp,
  Info,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  Square,
  X,
} from "lucide-react";
import { AiConnect } from "@/components/app/AiConnect";
import { useApp } from "@/app/AppContext";
import { useQuery } from "@/hooks/useQuery";
import {
  effectiveModelId,
  getConfiguredProvider,
  getProviderEntry,
  loadAiSettings,
  providerEndpoint,
  saveAiSettings,
} from "@/ai";
import { readCatalogCache } from "@/ai/models/cache";
import { withProviderPdf } from "@/ai/models/catalog";
import { choiceOptions, choicesFor } from "@/components/app/AiModelPicker";
import { Combobox } from "@/components/ui/combobox";
import type { AIProvider } from "@/ai/types";
import { revertHealthChangeSet } from "@/ai/agent/revert";
import { buildHealthContext } from "@/ai/context";
import { runHealthAgentTurn } from "@/ai/agent/engine";
import { commitHealthChangeSet } from "@/ai/agent/commit";
import { AIProviderError } from "@/ai/types";
import {
  addChatMessage,
  countChatMessages,
  createChatThread,
  deleteChatMessage,
  deleteChatTurn,
  discardChatChangeSet,
  getChatThread,
  getOrCreateChatThread,
  listChatMessages,
  listChatThreads,
  listThreadChangeSets,
  listThreadToolEvents,
  setChangeItemSelected,
  type ChangeSetWithItems,
} from "@/db/chat-repos";
import type { ChatMessageRecord, ChatThread, ChatToolEvent } from "@/db/schema";
import { PageHeader } from "@/components/app/PageHeader";
import { Loading } from "@/components/app/Loading";
import { useToast } from "@/components/app/Toast";
import { aiErrorMessage } from "@/components/app/AiInterpretation";
import { ChangeSetPanel } from "@/components/chat/ChangeSetPanel";
import {
  AssistantContent,
  contentAsText,
  parseContentRefs,
  type RecordTitles,
} from "@/components/chat/AssistantContent";
import { recordKey, resolveRecordTitles } from "@/components/chat/record-title";
import { ThreadList } from "@/components/chat/ThreadList";
import { ThreadDetails } from "@/components/chat/ThreadDetails";
import { ToolCallList, toolCallFromEvent, type ToolCallView } from "@/components/chat/ToolCallList";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { MOTION_MS } from "@/lib/motion";
import { SomaMark } from "@/components/chat/SomaMark";
import { editDraftItem } from "@/ai/agent/draft-edit";
import { useI18n } from "@/lib/i18n";
import { formatTime } from "@/lib/utils";
import { deriveThreadTitle } from "@/db/chat-threads";

const MAX_AGENT_MESSAGES = 40;

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
/** Messages loaded per page of history; older ones arrive via "Show earlier". */
const MESSAGE_PAGE = 80;
const PANEL_PREF_KEY = "soma.assistant.threadPanel";
/** Below this window width the thread panel starts collapsed (nav w-52 + panel w-64 + transcript). */
const PANEL_AUTO_OPEN_WIDTH = 1200;
const THREAD_PARAM = "thread";
/** What the document importer reads; anything else dropped on the chat is ignored. */
const IMPORTABLE = /\.(pdf|jpe?g|png|webp)$/i;

function loadPanelPref(): boolean {
  try {
    const raw = localStorage.getItem(PANEL_PREF_KEY);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch {
    // localStorage unavailable → fall through to the width rule.
  }
  return window.innerWidth >= PANEL_AUTO_OPEN_WIDTH;
}

function savePanelPref(open: boolean): void {
  try {
    localStorage.setItem(PANEL_PREF_KEY, open ? "1" : "0");
  } catch {
    // Best-effort preference.
  }
}

type ThreadView = {
  thread: ChatThread;
  messages: ChatMessageRecord[];
  changeSets: ChangeSetWithItems[];
  toolEvents: ChatToolEvent[];
  total: number;
};

export function AiAnalysis() {
  const { profileId } = useApp();
  const { t, lang } = useI18n();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const requestedThreadId = (() => {
    const raw = params.get(THREAD_PARAM);
    return raw && /^\d+$/.test(raw) ? Number(raw) : null;
  })();

  // Provider + safety capsule are per profile; the thread is loaded separately
  // so switching chats never re-reads the whole record.
  const {
    data: boot,
    loading,
    reload: reloadBoot,
  } = useQuery(async () => {
    const [provider, context] = await Promise.all([
      getConfiguredProvider(),
      buildHealthContext(profileId),
    ]);
    return { provider, context };
  }, [profileId]);

  const [threadId, setThreadId] = React.useState<number | null>(null);
  const [threadTitle, setThreadTitle] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<ChatMessageRecord[]>([]);
  const [totalMessages, setTotalMessages] = React.useState(0);
  const [changeSets, setChangeSets] = React.useState<ChangeSetWithItems[]>([]);
  const [toolEvents, setToolEvents] = React.useState<ChatToolEvent[]>([]);
  const [liveCalls, setLiveCalls] = React.useState<ToolCallView[]>([]);
  const [streamText, setStreamText] = React.useState("");
  const [titles, setTitles] = React.useState<RecordTitles>(() => new Map());
  const [revertingSetId, setRevertingSetId] = React.useState<number | null>(null);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [providerOverride, setProviderOverride] = React.useState<AIProvider | null>(null);
  const [modelId, setModelId] = React.useState(() => effectiveModelId(loadAiSettings()));
  const navigate = useNavigate();
  const [context, setContext] = React.useState("");
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [savingSetId, setSavingSetId] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [showContext, setShowContext] = React.useState(false);
  const [panelOpen, setPanelOpen] = React.useState(loadPanelPref);
  const [switcherOpen, setSwitcherOpen] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [listVersion, setListVersion] = React.useState(0);
  const [copiedId, setCopiedId] = React.useState<number | null>(null);
  // Messages that should appear without the reveal animation: a thread's
  // history when it opens (it is not "new"), and an answer that replaces its own
  // streamed text, which is already on screen. Only a just-sent question and an
  // answer that arrives without streaming animate in.
  // Switching chats fades the old transcript out, swaps it while invisible and
  // fades the new one in, so nothing visibly jumps or blinks in between.
  const [phase, setPhase] = React.useState<"in" | "out">("in");
  const [settled, setSettled] = React.useState<ReadonlySet<number>>(() => new Set());
  const settle = (ids: number[]) => setSettled((current) => new Set([...current, ...ids]));
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const switcherRef = React.useRef<HTMLDivElement>(null);
  // Auto-scroll follows the transcript only while the reader is already at the
  // bottom: yanking the view down while they are re-reading an earlier answer is
  // the classic chat annoyance. When they are up in the history, a button
  // offers the jump instead of forcing it.
  const atBottomRef = React.useRef(true);
  const [showJump, setShowJump] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const loadRun = React.useRef(0);
  const switchingRef = React.useRef(false);
  const threadIdRef = React.useRef<number | null>(null);
  // Mirror of `pending` for the keyboard/URL handlers, which are memoized and
  // must not go stale between renders.
  const pendingRef = React.useRef(false);
  React.useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  React.useEffect(() => {
    if (boot) setContext(boot.context);
  }, [boot]);

  // Ids are per database, names change on edit: re-resolve from scratch.
  React.useEffect(() => {
    setTitles(new Map());
  }, [profileId]);

  const refreshList = () => setListVersion((n) => n + 1);

  /** Loads one thread's newest page and makes it current. */
  const loadThread = React.useCallback(
    async (id: number | null): Promise<void> => {
      const run = ++loadRun.current;
      let thread = id != null ? await getChatThread(id) : null;
      // A stale or foreign id in the URL falls back to the usual default thread.
      if (!thread || thread.profileId !== profileId)
        thread = await getOrCreateChatThread(profileId);
      const [[page, sets, events, total]] = await Promise.all([
        Promise.all([
          listChatMessages(thread.id, MESSAGE_PAGE),
          listThreadChangeSets(thread.id),
          listThreadToolEvents(thread.id),
          countChatMessages(thread.id),
        ]),
        switchingRef.current ? wait(MOTION_MS.quick) : null,
      ]);
      if (run !== loadRun.current) return;
      const view: ThreadView = {
        thread,
        messages: page,
        changeSets: sets,
        toolEvents: events,
        total,
      };
      setSettled(new Set(view.messages.map((m) => m.id)));
      setThreadId(view.thread.id);
      setThreadTitle(
        view.thread.title ??
          (view.messages.find((m) => m.role === "user")?.content
            ? deriveThreadTitle(view.messages.find((m) => m.role === "user")!.content)
            : null),
      );
      setMessages(view.messages);
      setTotalMessages(view.total);
      setChangeSets(view.changeSets);
      setToolEvents(view.toolEvents);
      setEditingId(null);
      setError(null);
      atBottomRef.current = true;
      setShowJump(false);
      switchingRef.current = false;
      setPhase("in");
      if (view.thread.id !== id) {
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.set(THREAD_PARAM, String(view.thread.id));
            return next;
          },
          { replace: true },
        );
      }
    },
    [profileId, setParams],
  );

  React.useEffect(() => {
    void loadThread(requestedThreadId);
  }, [loadThread, requestedThreadId]);

  React.useEffect(() => {
    threadIdRef.current = threadId;
  }, [threadId]);

  // Before paint, so an opened thread starts at its latest message instead of
  // drawing from the top and jumping down; also follows a streaming answer.
  React.useLayoutEffect(() => {
    if (!atBottomRef.current) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadId, messages, changeSets, pending, liveCalls, streamText, error]);

  // The composer grows with the draft up to the CSS max height, then scrolls —
  // a fixed two-row box hides everything a longer question says.
  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  React.useEffect(() => () => abortRef.current?.abort(), []);

  // Record names for the reference chips, resolved once per record and kept
  // across turns; a freshly cited record is looked up when its answer lands.
  React.useEffect(() => {
    const refs = messages
      .filter((message) => message.role === "assistant")
      .flatMap((message) => parseContentRefs(message.content))
      .filter((ref) => !titles.has(recordKey(ref)));
    if (!refs.length) return;
    let cancelled = false;
    void resolveRecordTitles(refs, profileId, t).then((resolved) => {
      if (cancelled) return;
      setTitles((current) => new Map([...current, ...resolved]));
    });
    return () => {
      cancelled = true;
    };
  }, [messages, titles, profileId, t]);

  // A document dropped anywhere on the window opens the importer with it. The
  // webview owns file drops (HTML drop events carry no paths in Tauri).
  React.useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type === "enter") {
          setDragging(payload.paths.some((path) => IMPORTABLE.test(path)));
        } else if (payload.type === "leave") {
          setDragging(false);
        } else if (payload.type === "drop") {
          setDragging(false);
          const path = payload.paths.find((candidate) => IMPORTABLE.test(candidate));
          if (path && !pendingRef.current) navigate("/labs/import", { state: { filePath: path } });
        }
      })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {
        // Outside the Tauri shell (tests, plain browser) there is no webview to listen to.
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [navigate]);

  // Header popover: any click outside or Escape closes it.
  React.useEffect(() => {
    if (!switcherOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!switcherRef.current?.contains(e.target as Node)) setSwitcherOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSwitcherOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [switcherOpen]);

  const openThread = React.useCallback(
    (id: number) => {
      if (pendingRef.current) return;
      setSwitcherOpen(false);
      if (id !== threadIdRef.current) {
        switchingRef.current = true;
        setPhase("out");
      }
      // `replace`, not push: the thread id is which conversation is on screen,
      // not a place you travelled to. Pushing would fill history with thread
      // switches, so leaving the page would take one "back" per chat opened.
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set(THREAD_PARAM, String(id));
          return next;
        },
        { replace: true },
      );
      window.setTimeout(() => inputRef.current?.focus(), 0);
    },
    [setParams],
  );

  // A new chat reuses an empty thread rather than stacking blank ones: the
  // current one if it has no messages, else any other empty active thread.
  const newThread = React.useCallback(async () => {
    if (pendingRef.current) return;
    setSwitcherOpen(false);
    if (threadId != null && messages.length === 0) {
      inputRef.current?.focus();
      return;
    }
    const existing = (await listChatThreads(profileId, { status: "active" })).find(
      (thread) => thread.messageCount === 0,
    );
    const target = existing ?? (await createChatThread(profileId));
    refreshList();
    openThread(target.id);
  }, [profileId, threadId, messages.length, openThread]);

  const togglePanel = React.useCallback(() => {
    setPanelOpen((open) => {
      savePanelPref(!open);
      return !open;
    });
  }, []);

  // ⌘⇧O new chat, ⌘⇧H toggle the list — page-scoped, so they never leak into
  // other screens and need nothing in the shell.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || !e.shiftKey) return;
      const key = e.key.toLowerCase();
      if (key === "o") {
        e.preventDefault();
        void newThread();
      } else if (key === "h") {
        e.preventDefault();
        togglePanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newThread, togglePanel]);

  // Same list as Settings → AI, from the cached catalog (no network here).
  // Memoized: the page re-renders on every streamed token.
  const modelList = React.useMemo(() => {
    const settings = loadAiSettings();
    const entry = getProviderEntry(settings.providerId);
    if (!entry) return null;
    const cached = readCatalogCache(entry.id, providerEndpoint(settings));
    const live = cached ? withProviderPdf(cached.models, entry.pdf) : null;
    return choicesFor(entry, live, modelId, settings.modelCaps, false);
  }, [modelId]);
  const modelOptions = React.useMemo(
    () => (modelList ? choiceOptions(modelList, t) : []),
    [modelList, t],
  );

  if (loading || !boot || threadId == null) return <Loading />;

  if (!boot.provider) {
    return (
      <>
        <PageHeader title={t("aiAnalysis.title")} description={t("aiAnalysis.description")} />
        <AiConnect onConnected={reloadBoot} />
      </>
    );
  }

  const provider = providerOverride ?? boot.provider;

  // Switching the model here is the same setting as in Settings → AI, applied
  // to the next question without leaving the chat.
  const changeModel = async (next: string) => {
    if (next === modelId || pending) return;
    const settings = loadAiSettings();
    try {
      const caps = modelList?.choices.find((c) => c.model.id === next)?.model.caps ?? null;
      const updated = { ...settings, modelId: next, customModel: "", modelCaps: caps };
      const nextProvider = await getConfiguredProvider(updated);
      if (!nextProvider) throw new Error("AI setup incomplete");
      saveAiSettings(updated);
      setProviderOverride(nextProvider);
      setModelId(next);
      toast.show(t("aiAnalysis.modelChanged", { model: next }));
    } catch {
      toast.error(t("errors.actionFailed"));
    }
  };

  const complete = async (history: ChatMessageRecord[], sourceMessage: ChatMessageRecord) => {
    setPending(true);
    setError(null);
    setLiveCalls([]);
    setStreamText("");
    // The turn re-runs from this question: its earlier calls are replaced.
    setToolEvents((current) => current.filter((event) => event.messageId !== sourceMessage.id));
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await runHealthAgentTurn({
        provider,
        profileId,
        threadId,
        sourceMessageId: sourceMessage.id,
        messages: history.slice(-MAX_AGENT_MESSAGES),
        language: lang,
        signal: controller.signal,
        onText: setStreamText,
        onToolActivity: (activity) =>
          setLiveCalls((current) => {
            const index = current.findIndex((call) => call.id === activity.id);
            if (index === -1) return [...current, activity];
            const next = [...current];
            next[index] = activity;
            return next;
          }),
      });
      const settings = loadAiSettings();
      const assistant = await addChatMessage({
        threadId,
        role: "assistant",
        content: result.content,
        providerId: provider.id,
        modelId: effectiveModelId(settings),
      });
      if (result.content.trim()) settle([assistant.id]);
      setMessages([...history, assistant]);
      setTotalMessages((n) => n + 1);
    } catch (caught) {
      if (caught instanceof AIProviderError && caught.kind === "cancelled") return;
      setError(aiErrorMessage(caught, t));
    } finally {
      abortRef.current = null;
      // A stopped or failed turn may already have drafted changes: show them.
      try {
        const [events, sets] = await Promise.all([
          listThreadToolEvents(threadId),
          listThreadChangeSets(threadId),
        ]);
        setToolEvents(events);
        setChangeSets(sets);
      } catch (caught) {
        console.error("Failed to reload the turn's tool calls and drafts", caught);
      }
      setLiveCalls([]);
      setStreamText("");
      setPending(false);
      refreshList();
    }
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    // Sending is an explicit "I want to see what happens next".
    atBottomRef.current = true;
    setShowJump(false);
    let base = messages;
    if (editingId != null) {
      // An edited question replaces its turn: the old question, its answer and
      // any unsaved draft go, and the new wording is asked fresh.
      if (!(await deleteChatTurn(threadId, editingId))) {
        toast.error(t("aiAnalysis.editBlocked"));
        return;
      }
      base = messages.filter((message) => message.id < editingId);
      setTotalMessages((n) => n - (messages.length - base.length));
      setChangeSets((current) => current.filter((set) => set.sourceMessageId < editingId));
      setToolEvents((current) => current.filter((event) => event.messageId < editingId));
      setEditingId(null);
    }
    const user = await addChatMessage({ threadId, role: "user", content: trimmed });
    const history = [...base, user];
    setMessages(history);
    setTotalMessages((n) => n + 1);
    if (!threadTitle) setThreadTitle(deriveThreadTitle(trimmed));
    setInput("");
    refreshList();
    await complete(history, user);
  };

  const stop = () => abortRef.current?.abort();

  const lastUser = [...messages].reverse().find((message) => message.role === "user");
  const lastUserEditable =
    lastUser != null &&
    !changeSets.some((set) => set.sourceMessageId >= lastUser.id && set.status === "committed");

  // Edit-and-resend works on the last question only: an earlier one has later
  // turns built on its answer.
  const startEdit = () => {
    if (pending || !lastUser) return;
    if (!lastUserEditable) {
      toast.error(t("aiAnalysis.editBlocked"));
      return;
    }
    setEditingId(lastUser.id);
    setInput(lastUser.content);
    window.setTimeout(() => {
      const el = inputRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }, 0);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setInput("");
  };

  const retry = () => {
    if (pending) return;
    const last = messages[messages.length - 1];
    if (!last || last.role !== "user") return;
    void complete(messages, last);
  };

  // Re-ask the question that produced this answer. The old answer is dropped
  // from the view first, so the thread never shows two replies to one question.
  const regenerate = (assistantId: number) => {
    if (pending || assistantId !== lastAssistantId) return;
    const index = messages.findIndex((message) => message.id === assistantId);
    if (index < 1) return;
    const question = messages[index - 1];
    if (question.role !== "user") return;
    const history = messages.slice(0, index);
    setMessages(history);
    setTotalMessages((n) => Math.max(0, n - 1));
    atBottomRef.current = true;
    void (async () => {
      await deleteChatMessage(assistantId);
      await complete(history, question);
    })();
  };

  const copyMessage = async (message: ChatMessageRecord) => {
    try {
      await navigator.clipboard.writeText(contentAsText(message.content, titles, t));
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId((id) => (id === message.id ? null : id)), 1500);
      toast.show(t("aiAnalysis.copied"));
    } catch {
      toast.error(t("errors.actionFailed"));
    }
  };

  // Older history is prepended while keeping the reader's place: the scroll
  // offset is shifted by exactly the height the new rows added above.
  const showEarlier = async () => {
    const first = messages[0];
    if (!first) return;
    const el = scrollRef.current;
    const before = el ? el.scrollHeight - el.scrollTop : 0;
    const older = await listChatMessages(threadId, MESSAGE_PAGE, first.id);
    atBottomRef.current = false;
    settle(older.map((m) => m.id));
    setMessages((current) => [...older, ...current]);
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - before;
    });
  };

  const selectChange = async (setId: number, itemId: number, selected: boolean) => {
    await setChangeItemSelected(itemId, selected);
    setChangeSets((current) =>
      current.map((set) =>
        set.id === setId
          ? {
              ...set,
              items: set.items.map((item) => (item.id === itemId ? { ...item, selected } : item)),
            }
          : set,
      ),
    );
  };

  const saveChangeSet = async (setId: number) => {
    setSavingSetId(setId);
    setError(null);
    try {
      await commitHealthChangeSet(profileId, setId);
      const [sets, freshContext] = await Promise.all([
        listThreadChangeSets(threadId),
        buildHealthContext(profileId),
      ]);
      setChangeSets(sets);
      setContext(freshContext);
      setTitles(new Map());
      refreshList();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setChangeSets(await listThreadChangeSets(threadId));
    } finally {
      setSavingSetId(null);
    }
  };

  const revertChangeSet = async (setId: number) => {
    setRevertingSetId(setId);
    setError(null);
    try {
      await revertHealthChangeSet(profileId, setId);
      const [sets, freshContext] = await Promise.all([
        listThreadChangeSets(threadId),
        buildHealthContext(profileId),
      ]);
      setChangeSets(sets);
      setContext(freshContext);
      setTitles(new Map());
      toast.show(t("aiAnalysis.changes.revertedToast"));
      refreshList();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setRevertingSetId(null);
    }
  };

  const discardChangeSet = async (setId: number) => {
    await discardChatChangeSet(setId);
    setChangeSets((current) =>
      current.map((set) => (set.id === setId ? { ...set, status: "discarded" } : set)),
    );
    refreshList();
  };

  const starters = [
    t("aiAnalysis.starter1"),
    t("aiAnalysis.starter2"),
    t("aiAnalysis.starterLog"),
    t("aiAnalysis.starterFix"),
  ];

  // A change set belongs to the turn that produced it, not to the end of the
  // transcript: anchor it to that turn's assistant reply (its own user message
  // when the reply is still missing) so it scrolls away with its own history
  // instead of hanging under every later answer.
  const setsByAnchor = new Map<number, ChangeSetWithItems[]>();
  const orphanSets: ChangeSetWithItems[] = [];
  for (const set of changeSets) {
    if (set.status === "superseded") continue;
    const sourceIndex = messages.findIndex((message) => message.id === set.sourceMessageId);
    if (sourceIndex === -1) {
      orphanSets.push(set);
      continue;
    }
    const reply = messages.slice(sourceIndex + 1).find((message) => message.role === "assistant");
    const anchorId = reply?.id ?? messages[sourceIndex].id;
    setsByAnchor.set(anchorId, [...(setsByAnchor.get(anchorId) ?? []), set]);
  }

  const renderChangeSet = (set: ChangeSetWithItems) => (
    <ChangeSetPanel
      key={set.id}
      changeSet={set}
      saving={savingSetId === set.id}
      onSelect={(itemId, selected) => void selectChange(set.id, itemId, selected)}
      onEditItem={async (itemId, patch) => {
        const updated = await editDraftItem(profileId, set.id, itemId, patch);
        setChangeSets((current) =>
          current.map((entry) => (entry.id === updated.id ? updated : entry)),
        );
      }}
      onSave={() => void saveChangeSet(set.id)}
      onDiscard={() => void discardChangeSet(set.id)}
      reverting={revertingSetId === set.id}
      onRevert={() => void revertChangeSet(set.id)}
    />
  );

  const callsByMessage = new Map<number, ToolCallView[]>();
  for (const event of toolEvents) {
    callsByMessage.set(event.messageId, [
      ...(callsByMessage.get(event.messageId) ?? []),
      toolCallFromEvent(event),
    ]);
  }

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  const currentTitle = threadTitle ?? t("aiAnalysis.threads.newUntitled");

  const threadListProps = {
    profileId,
    currentId: threadId,
    busy: pending,
    refreshKey: listVersion,
    onOpen: openThread,
    onNew: () => void newThread(),
    onCurrentGone: () => void loadThread(null),
    onChanged: () => {
      refreshList();
      void getChatThread(threadId).then((thread) => {
        if (!thread) return;
        setThreadTitle(
          thread.title ??
            (messages.find((m) => m.role === "user")
              ? deriveThreadTitle(messages.find((m) => m.role === "user")!.content)
              : null),
        );
      });
    },
  };

  return (
    <>
      <PageHeader title={t("aiAnalysis.title")} />
      <div className="flex min-h-0 flex-1 gap-4">
        <aside
          aria-hidden={!panelOpen}
          inert={!panelOpen}
          className={cn(
            "hidden shrink-0 overflow-hidden border-r transition-[width,opacity,margin,border-color] duration-[var(--motion-slow)] ease-out-soft md:flex",
            panelOpen ? "w-64 opacity-100" : "-mr-4 w-0 border-transparent opacity-0",
          )}
        >
          <div
            className={cn(
              "flex w-61 shrink-0 flex-col pr-3 transition-transform duration-[var(--motion-slow)] ease-out-soft",
              !panelOpen && "-translate-x-4",
            )}
          >
            <ThreadList {...threadListProps} className="min-h-0 flex-1" />
          </div>
        </aside>
        <div className="relative mx-auto flex w-full max-w-3xl min-w-0 min-h-0 flex-1 flex-col">
          {dragging && (
            <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-background/90 text-sm">
              <FileUp className="size-6 text-primary" />
              <p className="font-medium">{t("aiAnalysis.dropTitle")}</p>
              <p className="text-xs text-muted-foreground">{t("aiAnalysis.dropHint")}</p>
            </div>
          )}
          <div className="mb-1 flex items-center gap-1.5 border-b pb-2">
            <Tooltip
              content={`${t(panelOpen ? "aiAnalysis.threads.hidePanel" : "aiAnalysis.threads.showPanel")} (⌘⇧H)`}
            >
              <Button
                variant="ghost"
                size="iconSm"
                onClick={togglePanel}
                aria-label={t(
                  panelOpen ? "aiAnalysis.threads.hidePanel" : "aiAnalysis.threads.showPanel",
                )}
                aria-pressed={panelOpen}
                className="hidden text-muted-foreground md:inline-flex"
              >
                <PanelLeft />
              </Button>
            </Tooltip>
            <div ref={switcherRef} className="relative min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setSwitcherOpen((open) => !open)}
                aria-haspopup="dialog"
                aria-expanded={switcherOpen}
                className="flex max-w-full items-center gap-1 rounded-md px-2 py-1 text-left text-sm font-medium hover:bg-muted"
              >
                <span className={cn("truncate", !threadTitle && "text-muted-foreground")}>
                  {currentTitle}
                </span>
                <ChevronDown
                  className={cn(
                    "size-3.5 shrink-0 text-muted-foreground transition-transform",
                    switcherOpen && "rotate-180",
                  )}
                />
              </button>
              {switcherOpen && (
                <div
                  role="dialog"
                  aria-label={t("aiAnalysis.threads.title")}
                  className="absolute top-full left-0 z-30 mt-1 flex max-h-[70vh] w-80 flex-col rounded-lg border bg-popover p-2 shadow-lg"
                >
                  <ThreadList {...threadListProps} autoFocusSearch className="min-h-0 flex-1" />
                </div>
              )}
            </div>
            {modelOptions.length > 0 && (
              <Tooltip content={t("aiAnalysis.model")}>
                <div className="w-44 shrink-0">
                  <Combobox
                    value={modelId}
                    onChange={(value) => void changeModel(value)}
                    options={modelOptions}
                    disabled={pending}
                    size="sm"
                    allowCustom
                    aria-label={t("aiAnalysis.model")}
                  />
                </div>
              </Tooltip>
            )}
            <Tooltip content={t("aiAnalysis.viewContext")}>
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => setShowContext((value) => !value)}
                aria-label={t("aiAnalysis.viewContext")}
                aria-pressed={showContext}
                className={cn("text-muted-foreground", showContext && "bg-muted text-foreground")}
              >
                <Eye />
              </Button>
            </Tooltip>
            <Tooltip content={t("aiAnalysis.threads.details")}>
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => setDetailsOpen(true)}
                aria-label={t("aiAnalysis.threads.details")}
                className="text-muted-foreground"
              >
                <Info />
              </Button>
            </Tooltip>
            <Tooltip content={`${t("aiAnalysis.threads.new")} (⌘⇧O)`}>
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => void newThread()}
                disabled={pending}
                aria-label={t("aiAnalysis.threads.new")}
                className="text-muted-foreground"
              >
                <Plus />
              </Button>
            </Tooltip>
          </div>
          {showContext && (
            <div className="mb-2 animate-reveal rounded-lg border bg-muted/40 p-3">
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                {t("aiAnalysis.contextExplainer")}
              </p>
              <pre className="max-h-40 overflow-auto text-[11px] leading-snug whitespace-pre-wrap text-muted-foreground">
                {context}
              </pre>
            </div>
          )}
          <div
            ref={scrollRef}
            onScroll={(event) => {
              const el = event.currentTarget;
              const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
              atBottomRef.current = atBottom;
              setShowJump((current) => (current === !atBottom ? current : !atBottom));
            }}
            className="min-h-0 flex-1 overflow-y-auto pr-1 [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-12px),transparent)]"
          >
            <div
              className={cn(
                "space-y-5 py-4 transition-[opacity,transform]",
                phase === "out"
                  ? "translate-y-1 opacity-0 duration-[var(--motion-quick)] ease-in-firm"
                  : "opacity-100 duration-[var(--motion-base)] ease-out-soft",
              )}
            >
              {messages.length < totalMessages && (
                <div className="flex justify-center">
                  <Button variant="outline" size="sm" onClick={() => void showEarlier()}>
                    {t("aiAnalysis.showEarlier")}
                  </Button>
                </div>
              )}
              {messages.length === 0 && !pending && (
                <div className="flex animate-reveal flex-col items-center gap-5 py-12 text-center">
                  <SomaMark size={72} />
                  <p className="max-w-sm text-sm text-muted-foreground">{t("aiAnalysis.empty")}</p>
                  <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
                    {starters.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => void send(starter)}
                        className="press rounded-xl border bg-card px-3.5 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-foreground/15 hover:bg-muted/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((message) => (
                <React.Fragment key={message.id}>
                  {/* Each bubble reveals itself on mount — a fresh reply, a page
                    of older history, the initial load — with the standard
                    capped stagger so a long thread does not draw itself over
                    seconds. An already-mounted bubble keeps its DOM node and
                    never replays. */}
                  <div
                    className={cn(
                      "group flex",
                      !settled.has(message.id) &&
                        (message.role === "user" ? "animate-message-in" : "animate-reveal"),
                      message.role === "user" ? "justify-end" : "justify-start",
                    )}
                  >
                    <div
                      className={cn(
                        "text-sm leading-relaxed transition-opacity",
                        message.role === "user"
                          ? "max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-secondary-foreground"
                          : "w-full min-w-0 px-1 text-foreground",
                        message.id === editingId && "opacity-50",
                      )}
                    >
                      {message.role === "assistant" ? (
                        <AssistantContent content={message.content} titles={titles} />
                      ) : (
                        message.content
                      )}
                      <div
                        className={cn(
                          "flex items-center gap-1 text-[10px] text-muted-foreground",
                          message.role === "user"
                            ? "-mb-1 mt-1 justify-end opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
                            : "mt-1",
                        )}
                      >
                        {message.role === "user" &&
                          message.id === lastUser?.id &&
                          lastUserEditable &&
                          !pending &&
                          editingId == null && (
                            <Tooltip content={`${t("aiAnalysis.editMessage")} (↑)`}>
                              <button
                                type="button"
                                onClick={startEdit}
                                aria-label={t("aiAnalysis.editMessage")}
                                className="mr-1 inline-flex size-6 items-center justify-center rounded-md outline-none hover:bg-background/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                <Pencil className="size-3" />
                              </button>
                            </Tooltip>
                          )}
                        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                        {message.role === "assistant" && (
                          // Icon-only actions: the tooltip carries the meaning, the
                          // aria-label carries it for screen readers. Shown on
                          // hover/focus, and always on the latest answer.
                          <span
                            className={cn(
                              "ml-1 flex items-center gap-0.5 transition-opacity",
                              message.id === lastAssistantId
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
                            )}
                          >
                            <Tooltip content={t("aiAnalysis.copyAnswer")}>
                              <button
                                type="button"
                                onClick={() => void copyMessage(message)}
                                aria-label={t("aiAnalysis.copyAnswer")}
                                className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 outline-none"
                              >
                                {copiedId === message.id ? (
                                  <Check className="size-3.5 text-success-strong" />
                                ) : (
                                  <Copy className="size-3.5" />
                                )}
                              </button>
                            </Tooltip>
                            {/* Only the latest answer: later turns were built on an older one. */}
                            {message.id === lastAssistantId && (
                              <Tooltip
                                content={t(
                                  pending
                                    ? "aiAnalysis.regenerateBlocked"
                                    : "aiAnalysis.regenerateAnswer",
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={() => regenerate(message.id)}
                                  disabled={pending}
                                  aria-label={t("aiAnalysis.regenerateAnswer")}
                                  className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 outline-none disabled:opacity-50"
                                >
                                  <RefreshCw className="size-3.5" />
                                </button>
                              </Tooltip>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {message.role === "user" && callsByMessage.has(message.id) && (
                    <ToolCallList calls={callsByMessage.get(message.id)!} />
                  )}
                  {setsByAnchor.get(message.id)?.map(renderChangeSet)}
                </React.Fragment>
              ))}
              {orphanSets.map(renderChangeSet)}
              {pending && <ToolCallList calls={liveCalls} live />}
              {pending && streamText && (
                // The answer as it is written; replaced by the saved message once
                // the turn ends. Citations resolve when that message lands.
                <div className="flex justify-start" aria-live="polite">
                  <div className="w-full min-w-0 px-1 text-sm leading-relaxed text-foreground">
                    <AssistantContent content={streamText} titles={titles} />
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-primary/60 align-middle" />
                  </div>
                </div>
              )}
              {pending && !streamText && (
                <div
                  className="flex animate-fade-in items-center gap-2.5 px-1 text-sm text-muted-foreground"
                  role="status"
                  aria-live="polite"
                >
                  <SomaMark size={22} state="thinking" />
                  {t("aiAnalysis.thinking")}
                </div>
              )}
              {error && (
                <div
                  role="alert"
                  data-error
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p>{error}</p>
                    {messages[messages.length - 1]?.role === "user" && (
                      <Button size="sm" variant="outline" className="mt-2" onClick={retry}>
                        {t("aiAnalysis.retry")}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="relative mt-2">
            {editingId != null && (
              <div className="mb-2 flex items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
                <Pencil className="size-3.5 shrink-0" />
                <span className="flex-1">{t("aiAnalysis.editing")}</span>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-background hover:text-foreground"
                >
                  <X className="size-3" /> {t("common.cancel")} (Esc)
                </button>
              </div>
            )}
            {showJump && (
              <button
                type="button"
                onClick={() => {
                  const el = scrollRef.current;
                  if (!el) return;
                  el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
                  atBottomRef.current = true;
                  setShowJump(false);
                }}
                aria-label={t("aiAnalysis.jumpToLatest")}
                className="absolute -top-12 left-1/2 z-10 inline-flex -translate-x-1/2 animate-fade-in items-center gap-1 rounded-full border bg-popover px-3 py-1.5 text-xs shadow-md transition-colors hover:bg-muted"
              >
                <ArrowDown className="size-3" />
                {t("aiAnalysis.jumpToLatest")}
              </button>
            )}
            <div
              className="rounded-2xl border bg-card shadow-sm transition-[border-color,box-shadow] focus-within:border-ring/60 focus-within:ring-2 focus-within:ring-ring/20"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  event.preventDefault();
                  inputRef.current?.focus();
                }
              }}
            >
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  // isComposing: an IME candidate window is open, so Enter is
                  // picking a character, not sending the message.
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(input);
                  } else if (event.key === "ArrowUp" && !input && editingId == null) {
                    event.preventDefault();
                    startEdit();
                  } else if (event.key === "Escape" && editingId != null) {
                    event.preventDefault();
                    cancelEdit();
                  }
                }}
                placeholder={t("aiAnalysis.placeholder")}
                rows={1}
                className="max-h-48 min-h-[2.75rem] resize-none overflow-y-auto border-0 bg-transparent px-4 pt-3 pb-1 shadow-none focus-visible:ring-0"
              />
              <div className="flex items-center gap-2 px-2 pb-2">
                {/* Not a message attachment: it opens the document importer, so the
                    icon and label both say "import", not "paperclip". */}
                <Tooltip content={t("aiAnalysis.attachDocument")}>
                  <Link
                    to="/labs/import"
                    aria-label={t("aiAnalysis.attachDocument")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <FileUp className="size-4" />
                    <span className="hidden sm:inline">{t("aiAnalysis.importDocument")}</span>
                  </Link>
                </Tooltip>
                <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground/80">
                  {t("aiAnalysis.inputHint")}
                </span>
                {pending ? (
                  <Tooltip content={t("aiAnalysis.stop")}>
                    <Button
                      onClick={stop}
                      size="iconSm"
                      variant="outline"
                      aria-label={t("aiAnalysis.stop")}
                      className="rounded-full"
                    >
                      <Square className="size-3 fill-current" />
                    </Button>
                  </Tooltip>
                ) : (
                  <Button
                    onClick={() => void send(input)}
                    disabled={!input.trim()}
                    size="iconSm"
                    aria-label={t("aiAnalysis.send")}
                    className="press rounded-full transition-[opacity,transform]"
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                )}
              </div>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-muted-foreground/70">
              {t("aiAnalysis.disclaimer")}
            </p>
          </div>
        </div>
      </div>
      <ThreadDetails threadId={threadId} open={detailsOpen} onClose={() => setDetailsOpen(false)} />
    </>
  );
}
