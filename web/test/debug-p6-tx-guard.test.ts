// File: web/test/debug-p6-tx-guard.test.ts
// F-4 (one write at a time), F-5 (a slow receipt is not "Nothing was spent"), F-13 (latest response wins).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WaitForTransactionReceiptTimeoutError } from "viem";
import { describe, expect, it } from "vitest";
import { createLatestGate, guarded, txBusy, waitUntilAtLeast } from "../components/async-guards";
import { TxStatus } from "../components/TxStatus";
import { MINED_REVERTED, explainError } from "../lib/errors";

const HASH = "0xabc0000000000000000000000000000000000000000000000000000000000def" as const;

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

describe("in-flight guard (F-4)", () => {
  it("two presses without awaiting reach sendTransaction once", async () => {
    const flag = { current: false };
    const gate = deferred<string>();
    let sends = 0;
    const press = () => guarded(flag, async () => { sends += 1; return gate.promise; });
    const first = press();
    const second = press();
    expect(await second).toBeNull();
    gate.resolve("0xhash");
    expect(await first).toBe("0xhash");
    expect(sends).toBe(1);
  });

  it("releases the slot after success and after a throw", async () => {
    const flag = { current: false };
    await guarded(flag, async () => 1);
    await expect(guarded(flag, async () => { throw new Error("x"); })).rejects.toThrow("x");
    expect(flag.current).toBe(false);
    expect(await guarded(flag, async () => 2)).toBe(2);
  });

  it("buttons are busy while checking, signing, mining or unconfirmed", () => {
    for (const p of ["checking", "signing", "mining", "unconfirmed"]) expect(txBusy(p, false)).toBe(true);
    expect(txBusy("done", false)).toBe(false);
    expect(txBusy("idle", true)).toBe(true);
  });
});

describe("after-send failures (F-5)", () => {
  it("a receipt timeout is not 'Nothing was spent' and says do not press again", () => {
    const e = explainError(new WaitForTransactionReceiptTimeoutError({ hash: HASH }));
    expect(e.name).toBe("SentUnconfirmed");
    expect(e.body).not.toContain("Nothing was spent");
    expect(e.body).toContain("Do not press again");
  });

  it("a mined revert says only gas was spent", () => {
    const e = explainError(new Error(MINED_REVERTED));
    expect(e.body).toContain("only gas was spent");
    expect(e.body).not.toContain("Nothing was spent");
  });

  it("the error box keeps the explorer link when a hash exists", () => {
    const html = renderToStaticMarkup(createElement(TxStatus, { state: { phase: "error", hash: HASH, error: explainError(new Error(MINED_REVERTED)) } }));
    expect(html).toContain(`/tx/${HASH}`);
    const pending = renderToStaticMarkup(createElement(TxStatus, { state: { phase: "unconfirmed", hash: HASH, error: explainError(new WaitForTransactionReceiptTimeoutError({ hash: HASH })) } }));
    expect(pending).toContain(`/tx/${HASH}`);
    expect(pending).toContain("Do not press again");
  });
});

describe("latest response wins (F-12, F-13)", () => {
  it("an older read resolving last is dropped", async () => {
    const gate = createLatestGate();
    const shown: string[] = [];
    const older = deferred<string>();
    const newer = deferred<string>();
    const apply = async (p: Promise<string>) => { const t = gate.begin(); const v = await p; if (gate.isCurrent(t)) shown.push(v); };
    const a = apply(older.promise);
    const b = apply(newer.promise);
    newer.resolve("spare");
    older.resolve("main");
    await Promise.all([a, b]);
    expect(shown).toEqual(["spare"]);
  });

  it("waits until the node reports the receipt's block", async () => {
    const heights = [9n, 10n, 12n];
    let i = 0;
    expect(await waitUntilAtLeast(async () => heights[Math.min(i++, 2)]!, 12n, 5, 1)).toBe(true);
    expect(await waitUntilAtLeast(async () => 1n, 12n, 2, 1)).toBe(false);
  });
});
