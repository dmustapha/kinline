// File: web/test/debug-p2-copy-guard.test.ts
// Debug phase 2 guard: no em-dash or en-dash in anything a visitor or a judge reads (app source and the shipped docs).
// The generated PROOF.md is included on purpose: its emitter template writes em-dashes, so a regeneration must be
// followed by `bash scripts/strip-proof-dashes.sh` or this test goes red before the submission does.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const DASH = new RegExp(String.fromCharCode(91, 0x2013, 0x2014, 93));
const SKIP = new Set(["node_modules", ".next", "test-results", "playwright-report", "lib-ignored"]);

function walk(dir: string, exts: string[], out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, exts, out);
    else if (exts.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

function offenders(files: string[]): string[] {
  return files.filter((f) => DASH.test(readFileSync(f, "utf8"))).map((f) => f.replace(ROOT + "/", ""));
}

describe("copy guard: no em-dash or en-dash in shipped text", () => {
  it("web app source carries none", () => {
    const files = ["app", "components", "features", "lib"].flatMap((d) => walk(join(ROOT, "web", d), [".ts", ".tsx", ".css"]));
    expect(files.length).toBeGreaterThan(30);
    expect(offenders(files)).toEqual([]);
  });

  it("scripts, shared code and runbooks carry none", () => {
    const files = [
      ...walk(join(ROOT, "scripts"), [".ts", ".mjs", ".sh", ".md"]),
      ...walk(join(ROOT, "shared"), [".ts"]),
      ...walk(join(ROOT, "docs/runbook"), [".md"]),
      ...walk(join(ROOT, "submission"), [".md"]),
    ];
    expect(offenders(files)).toEqual([]);
  });

  it("the judge-facing root documents carry none", () => {
    const docs = ["PROOF.md", "JUDGE.md", "LIMITATIONS.md", "SECURITY.md", "CLAIMS.md", "SUBMISSION_STATUS.md", "USER-ONBOARDING.md", "PROPOSALS.md", "HONESTY-LEDGER.md", "DEBUG-REPORT.md", "DEBUG-RESULTS.md"];
    const files = docs.map((d) => join(ROOT, d)).filter((f) => {
      try {
        return statSync(f).isFile();
      } catch {
        return false;
      }
    });
    expect(files.length).toBeGreaterThan(5);
    expect(offenders(files)).toEqual([]);
  });
});
