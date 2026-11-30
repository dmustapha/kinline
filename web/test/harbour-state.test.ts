// File: web/test/harbour-state.test.ts
// State mapping for the harbour (DESIGN-V2/DESIGN.md 3.2 to 3.4): zone by health, rope by pledge, hold by dry run and
// cooldown, and the one-sentence labels screen readers hear.
import { describe, expect, it } from "vitest";
import {
  TILT, cooldownFraction, describeBoard, describeLoan, holdFor, ropeFor, ropeTension, ropeTied, zoneFor,
} from "../components/harbour/geometry";
import type { LoanFloat } from "../components/harbour/types";

describe("zone", () => {
  it("maps health to zone at the deployed rules", () => {
    expect(zoneFor(null)).toBe("unread");
    expect(zoneFor(Number.NaN)).toBe("unread");
    expect(zoneFor(0)).toBe("unread");
    expect(zoneFor(0.94)).toBe("underwater");
    expect(zoneFor(1)).toBe("under-line");
    expect(zoneFor(1.13)).toBe("under-line");
    expect(zoneFor(1.25)).toBe("near");
    expect(zoneFor(1.39)).toBe("near");
    expect(zoneFor(1.5)).toBe("safe");
    expect(zoneFor(3)).toBe("safe");
    expect(zoneFor(3.01)).toBe("far-above");
  });
  it("follows the vault's own rules when they differ", () => {
    expect(zoneFor(1.3, 1.35, 1.6)).toBe("under-line");
    expect(zoneFor(1.55, 1.35, 1.6)).toBe("near");
  });
  it("lists only under the line, more under the water", () => {
    expect(TILT.safe).toBe(0);
    expect(TILT.near).toBe(0);
    expect(TILT["under-line"]).toBe(-10);
    expect(TILT.underwater).toBe(-18);
  });
});

describe("rope", () => {
  it("derives tension from state", () => {
    expect(ropeTension("none")).toBeNull();
    expect(ropeTension("released")).toBeNull();
    expect(ropeTension("pending")).toBe("slack");
    expect(ropeTension("expired")).toBe("slack");
    expect(ropeTension("active")).toBe("taut");
    expect(ropeTension("spent")).toBe("shortened");
  });
  it("maps the vault pledge state and the record", () => {
    expect(ropeFor("none")).toBe("none");
    expect(ropeFor("pending")).toBe("pending");
    expect(ropeFor("active")).toBe("active");
    expect(ropeFor("active", { rescuedBefore: true })).toBe("spent");
    expect(ropeFor("expired")).toBe("expired");
    expect(ropeFor("none", { released: true })).toBe("released");
  });
  it("is tied unless absent or gone home", () => {
    expect(ropeTied("none")).toBe(false);
    expect(ropeTied("released")).toBe(false);
    expect(["pending", "active", "spent", "expired"].every((s) => ropeTied(s as never))).toBe(true);
  });
});

describe("hand-hold", () => {
  it("is lit only when the dry run of the exact press passed and no cooldown runs", () => {
    expect(holdFor({ dryOk: true, cooldownSecondsLeft: 0 })).toBe("lit");
    expect(holdFor({ dryOk: false, cooldownSecondsLeft: 0 })).toBe("dark");
    expect(holdFor({ dryOk: null, cooldownSecondsLeft: 0 })).toBe("dark");
    expect(holdFor({ dryOk: true, cooldownSecondsLeft: 59 * 60 })).toBe("cooldown");
  });
  it("draws the cooldown arc at its true elapsed fraction", () => {
    expect(cooldownFraction(3600, 3600)).toBe(0);
    expect(cooldownFraction(59 * 60, 3600)).toBeCloseTo(1 / 60, 6);
    expect(cooldownFraction(900, 3600)).toBe(0.75);
    expect(cooldownFraction(0, 3600)).toBe(1);
  });
});

describe("labels", () => {
  const near: LoanFloat = { address: "0x8cdaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa8300", hf: 1.13, rope: "none" };
  it("says where one loan sits and what is tied to it", () => {
    expect(describeLoan(near)).toBe("Loan 0x8cda...8300 at 1.13 sits under the 1.25 rescue line; no backer has tied on.");
    expect(describeLoan({ ...near, rope: "active", hold: "lit", team: "TEAM" })).toContain("TEAM 0x8cda...8300");
    expect(describeLoan({ ...near, rope: "active", hold: "lit" })).toContain("anyone can press Rescue now");
    expect(describeLoan({ ...near, hf: null })).toContain("no trustworthy reading");
  });
  it("sums a board in one sentence", () => {
    const loans: LoanFloat[] = [near, { address: "0x1", hf: 1.39, rope: "none" }, { address: "0x2", hf: 40.2, rope: "none" }];
    expect(describeBoard(loans)).toBe("3 open loans drawn as floats at their real health: 1 is under the rescue line, and none has a backer.");
    expect(describeBoard([])).toBe("No open loans on QIELend right now.");
  });
  it("never uses an em dash", () => {
    expect(describeLoan(near) + describeBoard([near])).not.toMatch(/—/);
  });
});
