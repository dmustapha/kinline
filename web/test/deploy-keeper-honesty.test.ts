// Keeper honesty (verify milestone VM-1): no always-on keeper host exists and the keeper is unarmed, so no page may
// say the team runs it. The shipped sentence states the true state: unarmed, read-only, anyone can press Rescue.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const surfaces = ["components/Shell.tsx", "app/keeper/page.tsx", "app/proof/page.tsx"];

describe("keeper copy matches the deployed state", () => {
  it.each(surfaces)("%s does not claim a team-run keeper", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/run by the team|team-run|through Dec 5/i);
    expect(src).toMatch(/unarmed/);
    expect(src).toMatch(/press Rescue/);
  });
});
