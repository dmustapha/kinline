// File: web/test/route-path.test.ts
// Pins the fix for React #418 on the landing: a Vercel ISR regeneration renders "/" as "/index" on the server.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { routePath } from "../lib/route-path";

describe("routePath", () => {
  it("treats the ISR root alias as the root, so server and client pick the same frame", () => {
    expect(routePath("/index")).toBe("/");
    expect(routePath("/index/")).toBe("/");
    expect(routePath(null)).toBe("/");
    expect(routePath("/")).toBe("/");
  });
  it("leaves every other route alone", () => {
    expect(routePath("/loans")).toBe("/loans");
    expect(routePath("/loan/0xabc")).toBe("/loan/0xabc");
    expect(routePath("/indexes")).toBe("/indexes");
  });
  it("Shell branches on the normalised path, never the raw one", () => {
    const src = readFileSync(resolve(__dirname, "../components/Shell.tsx"), "utf8");
    expect(src).toContain("const path = routePath(usePathname());");
  });
});
