// File: web/test/format.test.ts
import { describe, expect, it } from "vitest";
import { cooldownSentence, formatAge, formatHealth, formatUsdc, parseUnitsSafe, shortAddress } from "../lib/format";

describe("format", () => {
  it("formats QUSDC and health", () => {
    expect(formatUsdc(50_000n)).toBe("0.05");
    expect(formatUsdc(4_012_966_865n)).toBe("4012.9668");
    expect(formatHealth(1_130_000_000_000_000_000n)).toBe("1.13");
    // The live vault answers uint256 max for a borrower with no loan; it must never print as a 78-digit number.
    expect(formatHealth(2n ** 256n - 1n)).toBe("no loan");
  });
  it("parses decimals strictly", () => {
    expect(parseUnitsSafe("0.05", 6)).toBe(50_000n);
    expect(parseUnitsSafe("1", 18)).toBe(10n ** 18n);
    expect(parseUnitsSafe("0.0000001", 6)).toBeNull();
    expect(parseUnitsSafe("abc", 6)).toBeNull();
    expect(parseUnitsSafe("", 6)).toBeNull();
    expect(parseUnitsSafe("-1", 6)).toBeNull();
  });
  it("words an age in human units", () => {
    expect(formatAge(84_360)).toBe("23.4 hours");
    expect(formatAge(30)).toBe("30 seconds");
  });
  it("words the cooldown wait in minutes and never goes negative", () => {
    expect(cooldownSentence(2_520)).toBe("A rescue just happened. Try again in 42 minutes.");
    expect(cooldownSentence(30)).toBe("A rescue just happened. Try again in about a minute.");
    expect(cooldownSentence(-5)).toBe("A rescue just happened. Try again in a moment.");
    expect(cooldownSentence(Number.NaN)).toBe("A rescue just happened. Try again in a moment.");
  });
  it("shortens addresses", () => {
    expect(shortAddress("0x8CdA928514D6F03A2F3B6d0c592bd45C92218300")).toBe("0x8CdA\u20268300");
  });
});
