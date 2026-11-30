// File: web/test/verify-m-app-redirect.test.ts
// Verify milestone regression: /app must be a server redirect to the borrow page, not an in-page redirect() that the browser
// follows after hydration (that logged "Failed to fetch RSC payload" console errors on about 2 loads in 5).
import { describe, expect, it } from "vitest";
import config from "../next.config";

describe("the /app entry", () => {
  it("is redirected by the server config to /borrow, temporarily", async () => {
    const rules = await config.redirects?.();
    expect(rules).toContainEqual({ source: "/app", destination: "/borrow", permanent: false });
  });
  it("the old borrow and rescue-list URLs land on /borrow and /loans", async () => {
    const rules = await config.redirects?.();
    expect(rules).toContainEqual({ source: "/app/borrow", destination: "/borrow", permanent: false });
    expect(rules).toContainEqual({ source: "/app/rescue", destination: "/loans", permanent: false });
  });
});
