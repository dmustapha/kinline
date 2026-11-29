// File: web/test/share-card.test.ts
// ShareCard server render (E-3): the card shows the link, the WhatsApp button, the copy button and a QR code for a valid
// borrower, and an honest notice instead of a broken link for a bad one.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShareCard } from "@/components/ShareCard";

const BORROWER = "0x000000000000000000000000000000000000dEaD";

describe("ShareCard", () => {
  it("renders link, WhatsApp, copy and QR for a valid borrower", () => {
    const html = renderToStaticMarkup(createElement(ShareCard, { borrower: BORROWER, origin: "https://kinline.example" }));
    expect(html).toContain(`https://kinline.example/app/pledge?borrower=${BORROWER}`);
    expect(html).toContain("https://wa.me/?text=");
    expect(html).toContain("Copy link");
    expect(html).toContain('aria-label="QR code for the invite link"');
    expect(html).toContain("This is a link, not a bond");
  });
  it("shows a notice, not a link, for a malformed borrower", () => {
    const html = renderToStaticMarkup(createElement(ShareCard, { borrower: "0x123", origin: "https://kinline.example" }));
    expect(html).toContain("No invite link yet");
    expect(html).not.toContain("wa.me");
  });
  it("shows a notice when the site origin is not known yet", () => {
    const html = renderToStaticMarkup(createElement(ShareCard, { borrower: BORROWER, origin: "" }));
    expect(html).toContain("No invite link yet");
  });
});
