// File: web/lib/rate-limit.ts
// Tiny fixed-window limiter keyed by caller. In-memory per server instance: it slows abuse, it is not the money cap.
// The money cap is the dust key's own balance (cents) plus the on-chain ledger in dust-ledger.ts.
// The map is bounded: expired entries are swept when it fills, and past `maxKeys` the oldest entry is dropped.
export const DEFAULT_MAX_KEYS = 10_000;

export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = DEFAULT_MAX_KEYS,
  ) {}

  get size(): number {
    return this.hits.size;
  }

  allow(key: string, now: number): boolean {
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.delete(key);
      this.makeRoom(now);
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (entry.count >= this.limit) return false;
    entry.count += 1;
    return true;
  }

  private makeRoom(now: number): void {
    if (this.hits.size < this.maxKeys) return;
    for (const [k, e] of this.hits) if (e.resetAt <= now) this.hits.delete(k);
    // Map keeps insertion order, so the first key is the oldest window still open.
    while (this.hits.size >= this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) return;
      this.hits.delete(oldest);
    }
  }
}

export const UNKNOWN_CALLER = "unknown";

/**
 * The caller key for rate limiting. Platform-set headers win (Vercel's own, then x-real-ip from a proxy); for
 * x-forwarded-for the LAST hop is used, because that is the one the nearest proxy appended, not one the client wrote.
 */
export function callerKey(headers: Headers): string {
  const vercel = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return vercel;
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const lastHop = headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return lastHop || UNKNOWN_CALLER;
}
