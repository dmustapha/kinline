// File: web/lib/rate-limit.ts
// Tiny fixed-window limiter keyed by caller. In-memory per server instance: it slows abuse, it is not the money cap.
// The money cap is the dust key's own balance (cents) plus the on-chain ledger in dust-ledger.ts.
export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  allow(key: string, now: number): boolean {
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (entry.count >= this.limit) return false;
    entry.count += 1;
    return true;
  }
}
