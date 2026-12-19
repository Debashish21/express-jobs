/** A generic name, so requests never carry anyone's personal details. */
export const USER_AGENT = "ExpressJobsBot/0.1 (job aggregator; reads public job boards)";

interface PoliteFetchOptions {
  /** Minimum gap between requests to the same host. */
  minGapMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

/**
 * fetch that identifies us, waits at least `minGapMs` between requests to the same host
 * (1 per second by default), and gives up after `timeoutMs`.
 */
export function createPoliteFetch({
  minGapMs = 1000,
  timeoutMs = 20_000,
  fetchImpl = fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = Date.now,
}: PoliteFetchOptions = {}) {
  // Per host: when the next request may start. Reserved synchronously, so parallel callers queue up.
  const nextSlot = new Map<string, number>();

  return async function politeFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const host = new URL(url).host;
    const slot = Math.max(now(), nextSlot.get(host) ?? 0);
    nextSlot.set(host, slot + minGapMs);
    const wait = slot - now();
    if (wait > 0) await sleep(wait);

    const headers = new Headers(init.headers);
    headers.set("User-Agent", USER_AGENT);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");

    return fetchImpl(url, { ...init, headers, signal: AbortSignal.timeout(timeoutMs) });
  };
}
