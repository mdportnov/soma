/**
 * Server address of a local model runner (Ollama, LM Studio). The HTTP scope
 * only lets the app reach this machine, so anything else is refused up front
 * with a clear reason instead of failing later as a network error.
 */

export type EndpointResult =
  { ok: true; url: string } | { ok: false; reason: "invalid" | "notLocal" };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/**
 * Normalizes what a user types or pastes: adds a missing scheme, drops a
 * trailing slash and the API suffix runners print in their docs
 * ("http://localhost:1234/v1", "…:11434/api"), keeps a non-default port.
 */
export function normalizeEndpoint(input: string, fallback: string): EndpointResult {
  const raw = input.trim() || fallback;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return { ok: false, reason: "invalid" };
  if (url.username || url.password || url.search || url.hash)
    return { ok: false, reason: "invalid" };
  if (!LOCAL_HOSTS.has(url.hostname.toLowerCase())) return { ok: false, reason: "notLocal" };
  const path = url.pathname
    .replace(/\/+$/, "")
    .replace(/\/(v1|api(\/v[01])?)$/i, "")
    .replace(/\/+$/, "");
  return { ok: true, url: `${url.protocol}//${url.host}${path}` };
}

/** The address to use for a provider: the saved one when valid, else the default. */
export function resolveEndpoint(saved: string | undefined, fallback: string): string {
  const result = normalizeEndpoint(saved ?? "", fallback);
  return result.ok ? result.url : fallback;
}
