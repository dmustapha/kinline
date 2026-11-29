// File: web/test/debug-p6-dust-rate-limit.test.ts
// Debug phase 6 (B-9): the limiter map is bounded and evicts expired windows, and the caller key prefers
// platform-set headers over the client-writable first x-forwarded-for value.
import { describe, expect, it } from "vitest";
import { callerKey, DEFAULT_MAX_KEYS, RateLimiter, UNKNOWN_CALLER } from "../lib/rate-limit";

describe("bounded limiter", () => {
  it("limiter map does not grow past its cap", () => {
    const l = new RateLimiter(5, 60_000);
    for (let i = 0; i < DEFAULT_MAX_KEYS + 500; i++) l.allow(`10.0.${i >> 8}.${i & 255}:${i}`, 1_000);
    expect(l.size).toBeLessThanOrEqual(DEFAULT_MAX_KEYS);
  });
  it("sweeps expired windows when it fills", () => {
    const l = new RateLimiter(1, 1_000, 3);
    for (const k of ["a", "b", "c"]) l.allow(k, 0);
    expect(l.allow("d", 5_000)).toBe(true);
    expect(l.size).toBe(1);
  });
  it("still limits a caller whose window is open", () => {
    const l = new RateLimiter(1, 60_000, 3);
    expect(l.allow("a", 0)).toBe(true);
    expect(l.allow("a", 10)).toBe(false);
  });
});

describe("caller key", () => {
  const h = (init: Record<string, string>) => new Headers(init);
  it("prefers x-vercel-forwarded-for, then x-real-ip, then the last x-forwarded-for hop", () => {
    expect(callerKey(h({ "x-vercel-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("1.1.1.1");
    expect(callerKey(h({ "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("2.2.2.2");
    expect(callerKey(h({ "x-forwarded-for": "6.6.6.6, 4.4.4.4" }))).toBe("4.4.4.4");
  });
  it("falls back to the shared unknown bucket", () => {
    expect(callerKey(h({}))).toBe(UNKNOWN_CALLER);
    expect(callerKey(h({ "x-forwarded-for": " " }))).toBe(UNKNOWN_CALLER);
  });
});
