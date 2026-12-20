import type { CatalogModel } from "./catalog";

/**
 * Last fetched model list per provider, so the picker opens instantly and
 * works offline. Bound to the endpoint it came from: a different local server
 * address must not show another server's models.
 */
export type CatalogCache = {
  v: 1;
  fetchedAt: number;
  endpoint: string | null;
  models: CatalogModel[];
};

const PREFIX = "soma.modelCatalog.";
/** Cloud lists change with releases — a day is fresh enough. */
export const CLOUD_TTL_MS = 24 * 60 * 60 * 1000;
/** Local runners change whenever the user pulls or deletes a model. */
export const LOCAL_TTL_MS = 60 * 1000;

export function readCatalogCache(providerId: string, endpoint: string | null): CatalogCache | null {
  try {
    const raw = localStorage.getItem(PREFIX + providerId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CatalogCache;
    if (parsed?.v !== 1 || !Array.isArray(parsed.models) || typeof parsed.fetchedAt !== "number") {
      return null;
    }
    if ((parsed.endpoint ?? null) !== endpoint) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCatalogCache(
  providerId: string,
  endpoint: string | null,
  models: CatalogModel[],
  now = Date.now(),
): CatalogCache {
  const entry: CatalogCache = { v: 1, fetchedAt: now, endpoint, models };
  try {
    localStorage.setItem(PREFIX + providerId, JSON.stringify(entry));
  } catch {
    // Storage full or unavailable: the list still works for this session.
  }
  return entry;
}

export function clearCatalogCache(providerId: string): void {
  try {
    localStorage.removeItem(PREFIX + providerId);
  } catch {
    return;
  }
}

export function isCatalogStale(
  entry: CatalogCache | null,
  local: boolean,
  now = Date.now(),
): boolean {
  if (!entry) return true;
  // A clock moved backwards also means "refresh".
  const age = now - entry.fetchedAt;
  return age < 0 || age > (local ? LOCAL_TTL_MS : CLOUD_TTL_MS);
}
