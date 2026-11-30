// File: web/test/stress-frontend-input.test.ts
// hackathon-stress frontend input classes: typed amounts (negatives, exponent forms, hex, 77 and 78 digit values,
// precision, unicode digits, whitespace), wallet events as untrusted input (accountsChanged storms with garbage
// payloads), and XSS through every rendered address and label sink. Pure, no DOM, no network.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseUnits } from "viem";
import { validateAmount } from "@/lib/format";
import { accountFromEvent } from "@/lib/wallet";
import { buildPledgeLink, buildWhatsAppUrl } from "@/lib/share";
import { Who } from "@/components/Who";

const UINT128 = 2n ** 128n - 1n;

describe("typed amounts (ST-FE-1)", () => {
  const refused = ["", " ", "-1", "-0.05", "+1", "1e3", "1E-2", "0x10", "1,5", "1.2.3", ".", "..", "NaN", "Infinity", "١", "１", "1 0", "0", "0.0", "00.000000", "0.0000001"];
  it.each(refused)("refuses %j for a 6-decimal amount", (text) => {
    expect(validateAmount(text, 6).ok).toBe(false);
  });

  it("refuses a 78-digit amount that no uint can hold and a 77-digit one above uint128, with plain copy", () => {
    for (const digits of [77, 78, 200]) {
      const r = validateAmount("9".repeat(digits), 18);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.message).toMatch(/too large/);
    }
  });

  it("accepts exactly the plain decimals viem would parse, with the same raw value (fuzzed)", () => {
    let rnd = 1234;
    const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff);
    for (let i = 0; i < 2_000; i++) {
      const decimals = next() % 2 ? 6 : 18;
      const whole = String(next() % 1_000_000);
      const fracLen = next() % (decimals + 3);
      const frac = Array.from({ length: fracLen }, () => String(next() % 10)).join("");
      const text = fracLen ? `${whole}.${frac}` : whole;
      const r = validateAmount(text, decimals);
      if (fracLen > decimals) { expect(r.ok, text).toBe(false); continue; }
      const raw = parseUnits(text, decimals);
      if (raw === 0n) { expect(r.ok, text).toBe(false); continue; }
      expect(r, text).toEqual({ ok: true, raw });
      expect(raw <= UINT128).toBe(true);
    }
  });

  it("the smallest unit and leading or trailing spaces behave", () => {
    expect(validateAmount("0.000001", 6)).toEqual({ ok: true, raw: 1n });
    expect(validateAmount("  0.05 ", 6)).toEqual({ ok: true, raw: 50_000n });
    expect(validateAmount(".5", 6)).toEqual({ ok: true, raw: 500_000n });
    expect(validateAmount("5.", 6)).toEqual({ ok: true, raw: 5_000_000n });
  });
});

describe("wallet events are untrusted input (ST-FE-2)", () => {
  it("a storm of garbage accountsChanged payloads never becomes the account", () => {
    const garbage: unknown[] = [undefined, null, 0, "0xabc", ["<script>"], [123], [null], [{}], ["0x" + "g".repeat(40)], "0x" + "a".repeat(40), [["0x" + "a".repeat(40)]], ["0x" + "a".repeat(41)]];
    for (const g of garbage) expect(accountFromEvent(g), JSON.stringify(g)).toBeNull();
    expect(accountFromEvent([])).toBeNull(); // the wallet disconnected
    const good = "0x85dc8944ED69055938B61a5b6478045Dffca47dF";
    expect(accountFromEvent([good, "0x" + "b".repeat(40)])).toBe(good);
    expect(accountFromEvent([good.toLowerCase()])).toBe(good.toLowerCase());
  });
});

describe("XSS through rendered addresses and labels", () => {
  const payloads = ["<script>alert(1)</script>", "\"><img src=x onerror=alert(1)>", "javascript:alert(1)", "<svg/onload=alert(1)>"];

  it("the address-naming component escapes whatever it is handed", () => {
    for (const p of payloads) {
      // escaped text inside an attribute is harmless; what must never appear is a raw tag or an attribute breakout
      for (const html of [renderToStaticMarkup(createElement(Who, { address: p })), renderToStaticMarkup(createElement(Who, { address: p, link: true }))]) {
        expect(html).not.toMatch(/<script|<img|<svg|"><|href="javascript:/i);
        if (p.includes("<")) expect(html).toContain("&lt;");
      }
    }
  });

  it("invite links refuse a non-address borrower and a hostile origin, and the WhatsApp text is URL-encoded", () => {
    for (const p of payloads) expect(() => buildPledgeLink("https://kinline.example", p)).toThrow();
    expect(() => buildPledgeLink("javascript:alert(1)//", "0x85dc8944ED69055938B61a5b6478045Dffca47dF")).toThrow();
    const url = buildWhatsAppUrl(buildPledgeLink("https://kinline.example", "0x85dc8944ED69055938B61a5b6478045Dffca47dF"));
    expect(url).not.toMatch(/[<>" ]/);
  });

  it("no source file renders raw HTML (regression guard over app, components, features, lib)", () => {
    const roots = ["app", "components", "features", "lib"].map((d) => join(__dirname, "..", d));
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) { walk(p); continue; }
        if (!/\.(ts|tsx)$/.test(name) || /\.test\.ts$/.test(name)) continue;
        if (/dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write|new Function\(|\beval\(/.test(readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    roots.forEach(walk);
    expect(hits).toEqual([]);
  });
});
