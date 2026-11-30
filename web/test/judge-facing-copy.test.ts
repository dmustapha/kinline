// Judge-facing copy: the keeper schedule is stated as a schedule (GitHub had run none of its scheduled passes at
// submission), the demo page reads "idle" instead of "NOT READY" between demos, the status-truth stamp is plain
// language, and the landing names the liquidation line (1.0) instead of an ambiguous "the line".
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const web = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const repo = (p: string) => readFileSync(resolve(__dirname, "..", "..", p), "utf8");

describe("judge-facing copy", () => {
  it.each([
    ["web", "app/keeper/page.tsx"],
    ["repo", "README.md"],
    ["repo", "LIMITATIONS.md"],
    ["repo", "submission/FEEDBACK.md"],
  ])("%s %s never states the keeper schedule as observed fact", (where, file) => {
    const src = where === "web" ? web(file) : repo(file);
    expect(src).not.toMatch(/(runs|makes) one read-only pass every 5 minutes/);
    expect(src).toMatch(/scheduled for one read-only pass every 5 minutes/);
    expect(src).toMatch(/started by hand/);
  });

  it("the demo page shows an idle position as idle, not as a failure", () => {
    const src = web("components/DemoGuided.tsx");
    expect(src).not.toMatch(/NOT READY/);
    expect(src).toMatch(/Idle between demos/);
  });

  // The status-truth feature must be deletable without breaking the suite (scripts/delete-status-truth-smoke.sh).
  it.skipIf(!existsSync(resolve(__dirname, "..", "features/status-truth/Panel.tsx")))("the status-truth page shows no internal state token", () => {
    expect(web("features/status-truth/Panel.tsx")).toMatch(/<Pill>Display only<\/Pill>/);
  });

  it("the landing names the liquidation line explicitly", () => {
    expect(web("app/page.tsx")).toMatch(/health falls below 1\.0, any stranger can liquidate it/);
  });
});
