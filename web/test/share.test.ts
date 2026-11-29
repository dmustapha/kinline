// File: web/test/share.test.ts
// Invite-your-backer link (E-3): link, WhatsApp URL, message and QR model. Offline: fetch is poisoned for the whole file.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildPledgeLink, buildQrModel, buildWhatsAppUrl, inviteMessage } from "@/lib/share";

const BORROWER = "0x000000000000000000000000000000000000dEaD";
const ORIGIN = "https://kinline.example";

beforeAll(() => { vi.stubGlobal("fetch", () => { throw new Error("network call attempted"); }); });
afterAll(() => { vi.unstubAllGlobals(); });

describe("buildPledgeLink", () => {
  it("prefills the borrower on the pledge page", () => {
    expect(buildPledgeLink(ORIGIN, BORROWER)).toBe(`${ORIGIN}/app/pledge?borrower=${BORROWER}`);
  });
  it("drops trailing slashes from the origin", () => {
    expect(buildPledgeLink(`${ORIGIN}//`, BORROWER)).toBe(`${ORIGIN}/app/pledge?borrower=${BORROWER}`);
  });
  it("accepts http localhost with a port", () => {
    expect(buildPledgeLink("http://localhost:3000", BORROWER)).toContain("http://localhost:3000/app/pledge?borrower=");
  });
  it("refuses a malformed address", () => {
    expect(() => buildPledgeLink(ORIGIN, "0x123")).toThrow(/valid wallet address/);
    expect(() => buildPledgeLink(ORIGIN, "")).toThrow(/valid wallet address/);
  });
  it("refuses an empty or path-carrying origin", () => {
    expect(() => buildPledgeLink("", BORROWER)).toThrow(/site address/);
    expect(() => buildPledgeLink("https://kinline.example/app", BORROWER)).toThrow(/site address/);
  });
});

describe("inviteMessage and WhatsApp URL", () => {
  const link = buildPledgeLink(ORIGIN, BORROWER);
  it("names the gift nature, the narrow use and the refund rules, and carries the link", () => {
    const text = inviteMessage(link);
    expect(text).toMatch(/gift/i);
    expect(text).toMatch(/only be spent on repaying my loan/);
    expect(text).toMatch(/returns to you when I repay, or after 30 days/);
    expect(text).toContain(link);
  });
  it("never promises a return, a yield or a guarantee, and uses no em dash", () => {
    const text = inviteMessage(link);
    expect(text).not.toMatch(/guarantee|yield|interest|profit|safe/i);
    expect(text).not.toMatch(/\u2014|\u2013/);
  });
  it("builds a wa.me deep link whose text round-trips", () => {
    const url = buildWhatsAppUrl(link);
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.slice("https://wa.me/?text=".length))).toBe(inviteMessage(link));
  });
});

describe("buildQrModel", () => {
  const link = buildPledgeLink(ORIGIN, BORROWER);
  it("draws a square grid with a quiet zone and a finder pattern", () => {
    const qr = buildQrModel(link);
    expect(qr.size).toBeGreaterThanOrEqual(33);
    expect((qr.size - 8 - 17) % 4).toBe(0);
    expect(qr.path).toContain("M4 4h1v1h-1z");
    expect(qr.path).not.toContain("M0 0h1v1h-1z");
  });
  it("is deterministic and depends on the text", () => {
    expect(buildQrModel(link)).toEqual(buildQrModel(link));
    expect(buildQrModel(link).path).not.toBe(buildQrModel(`${link}1`).path);
  });
  it("rejects empty and oversize input", () => {
    expect(() => buildQrModel("")).toThrow(/too long or empty/);
    expect(() => buildQrModel("x".repeat(301))).toThrow(/too long or empty/);
  });
  it("makes no network call", () => {
    expect(() => buildQrModel(link)).not.toThrow();
  });
});
