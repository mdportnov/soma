import * as React from "react";
import type { ProviderEntry } from "@/ai";
import { getApiKey } from "@/ai/keystore";
import type { CatalogModel } from "@/ai/models/catalog";
import { withProviderPdf } from "@/ai/models/catalog";
import {
  clearCatalogCache,
  isCatalogStale,
  readCatalogCache,
  writeCatalogCache,
} from "@/ai/models/cache";
import { fetchModelList } from "@/ai/models/fetch";
import { AIProviderError } from "@/ai/types";

export type ModelCatalogState = {
  /** The provider's live list (possibly from cache); null = never loaded. */
  live: CatalogModel[] | null;
  fetchedAt: number | null;
  loading: boolean;
  /** Last refresh failure; the cached list (if any) stays in `live`. */
  error: AIProviderError | null;
  /** Listing needs a key that is not saved yet. */
  needsKey: boolean;
  /** A key is (or may be) saved, but reading it waits for an explicit Refresh. */
  awaitingRefresh: boolean;
  refresh: () => void;
};

type Options = {
  /** Local runner address; null for cloud providers. */
  endpoint: string | null;
  /** Keychain hint: true saved, false absent, null unknown. */
  hasKey: boolean | null;
  /** Bump when the key is saved or removed: drops the cache and reloads. */
  keyVersion: number;
  /** The key the user just saved, held in memory so listing needs no keychain read. */
  freshKey: string | null;
  /** Reports whether an explicit refresh found a key in the keychain. */
  onKeyResolved?: (present: boolean) => void;
};

type Loaded = Pick<ModelCatalogState, "live" | "fetchedAt" | "loading" | "error">;

const EMPTY: Loaded = { live: null, fetchedAt: null, loading: false, error: null };

/**
 * The provider's current models: served from cache at once and refreshed from
 * the provider's listing API when stale. The keychain is read only on an
 * explicit Refresh — automatic refreshes run for providers that need no key
 * (local runners, OpenRouter's public list) or with a key just saved. A stale
 * result (provider switched mid-request) is dropped, and a failed refresh
 * keeps the last good list.
 */
export function useModelCatalog(provider: ProviderEntry | null, opts: Options): ModelCatalogState {
  const { endpoint, hasKey, keyVersion, freshKey } = opts;
  const providerId = provider?.id ?? "";
  const local = provider?.kind === "local";
  const scope = `${providerId}|${endpoint ?? ""}`;
  const keyRequired = !!provider && provider.auth === "required" && !provider.publicModelList;
  const needsKey = keyRequired && hasKey === false && !freshKey;

  // State is tagged with the provider/endpoint it belongs to, so a switch
  // never shows the previous provider's list for a render.
  const [loaded, setLoaded] = React.useState<{ scope: string } & Loaded>({ scope, ...EMPTY });
  const [nonce, setNonce] = React.useState(0);
  const lastKeyVersion = React.useRef(keyVersion);
  // Set by `refresh` for one scope, cleared once a fetch for it settles —
  // survives an effect re-run that aborts the first attempt (StrictMode).
  const forceRef = React.useRef<string | null>(null);
  const onKeyResolved = React.useRef(opts.onKeyResolved);
  React.useEffect(() => {
    onKeyResolved.current = opts.onKeyResolved;
  });

  React.useEffect(() => {
    if (!provider) {
      setLoaded({ scope, ...EMPTY });
      return;
    }
    const keyChanged = lastKeyVersion.current !== keyVersion;
    lastKeyVersion.current = keyVersion;
    if (keyChanged) clearCatalogCache(provider.id);

    const cached = readCatalogCache(provider.id, endpoint);
    setLoaded({
      scope,
      live: cached ? withProviderPdf(cached.models, provider.pdf) : null,
      fetchedAt: cached?.fetchedAt ?? null,
      loading: false,
      error: null,
    });
    const forced = forceRef.current === scope;
    if (forceRef.current && !forced) forceRef.current = null;
    if (needsKey) return;
    if (!forced && !isCatalogStale(cached, local)) return;
    // Without a fresh key, a key-required provider waits for Refresh.
    if (!forced && keyRequired && !freshKey) return;

    const controller = new AbortController();
    setLoaded((s) => ({ ...s, loading: true, error: null }));
    void (async () => {
      try {
        let apiKey: string | null = freshKey;
        if (!apiKey && forced && provider.auth !== "none") {
          apiKey = await getApiKey(provider.id).catch(() => null);
          onKeyResolved.current?.(!!apiKey);
        }
        const models = await fetchModelList(provider.id, {
          apiKey,
          endpoint,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        forceRef.current = null;
        const entry = writeCatalogCache(provider.id, endpoint, models);
        setLoaded({
          scope,
          live: withProviderPdf(models, provider.pdf),
          fetchedAt: entry.fetchedAt,
          loading: false,
          error: null,
        });
      } catch (e) {
        if (controller.signal.aborted) return;
        const error =
          e instanceof AIProviderError
            ? e
            : new AIProviderError(e instanceof Error ? e.message : String(e));
        if (error.kind === "cancelled") return;
        forceRef.current = null;
        setLoaded((s) => ({ ...s, loading: false, error }));
      }
    })();
    return () => controller.abort();
    // `provider` is a stable registry object per id; `scope` covers id + endpoint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, keyVersion, nonce, needsKey, keyRequired, freshKey, local]);

  const refresh = React.useCallback(() => {
    forceRef.current = scope;
    setNonce((n) => n + 1);
  }, [scope]);

  const current = loaded.scope === scope ? loaded : { scope, ...EMPTY };
  return {
    live: current.live,
    fetchedAt: current.fetchedAt,
    loading: current.loading,
    error: current.error,
    needsKey,
    awaitingRefresh:
      keyRequired && !needsKey && current.live === null && !current.loading && !current.error,
    refresh,
  };
}
