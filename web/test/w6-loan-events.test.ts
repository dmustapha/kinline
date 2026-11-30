// File: web/test/w6-loan-events.test.ts
// The Tape's reader: decode KinVault logs for one borrower (fixtures built with the real ABI), map to Tape entries.
import { describe, expect, it } from "vitest";
import { encodeEventTopics, encodeAbiParameters, getAbiItem, type AbiEvent } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import type { RawLog } from "@adapters/qie/blockscout";
import { decodeLoanLogs, loanEventsToTape, tapeClosed } from "../lib/loan-events";

const A = "0x85dc8944ed69055938b61a5b6478045dffca47df"; // TEAM BORROWER-NEAR-LINE
const R1 = "0x981f7de16bee1f6297fa36d751f62d455d599190"; // TEAM RELATIVE-QUSDC
const CALLER = "0x6e0956a15994e964b558505820e433f3bda89363"; // TEAM CALLER
const OTHER = "0x00000000000000000000000000000000000000c3";

type Name = "Pledged" | "Activated" | "Rescued" | "Released";

function log(name: Name, args: Record<string, unknown>, block: number, logIndex = 0, tx = `0x${block.toString(16).padStart(64, "0")}`): RawLog {
  const item = getAbiItem({ abi: kinVaultAbi, name }) as AbiEvent;
  const topics = encodeEventTopics({ abi: [item], eventName: name, args } as never) as string[];
  const nonIndexed = item.inputs.filter((i) => !i.indexed);
  const data = encodeAbiParameters(nonIndexed, nonIndexed.map((i) => args[i.name ?? ""]));
  return { address: "0xvault", topics, data, blockNumber: `0x${block.toString(16)}`, transactionHash: tx, logIndex: `0x${logIndex.toString(16)}`, timeStamp: "0x0" };
}

const FIXTURE: RawLog[] = [
  log("Released", { borrower: A, backer: R1, amount: 32_078n, why: "repaid" }, 12_263_460),
  log("Rescued", { borrower: A, caller: CALLER, repaid: 45_640n, tip: 2_282n, debtAfter: 168_000n }, 12_262_350),
  log("Pledged", { borrower: A, backer: R1, amount: 80_000n, qieIn: 0n }, 12_261_290),
  log("Activated", { borrower: A, debt: 214_000n }, 12_261_293),
  log("Pledged", { borrower: OTHER, backer: R1, amount: 50_000n, qieIn: 10n ** 18n }, 12_261_300),
];

describe("decodeLoanLogs", () => {
  it("keeps one borrower's events, oldest first, with block, tx and raw amounts", () => {
    const ev = decodeLoanLogs(FIXTURE, A.toUpperCase().replace("0X", "0x"));
    expect(ev.map((e) => e.kind)).toEqual(["pledged", "activated", "rescued", "released"]);
    expect(ev[0]).toMatchObject({ block: 12_261_290, backer: R1, amount: "80000", qieIn: "0" });
    expect(ev[1]).toMatchObject({ debt: "214000" });
    expect(ev[2]).toMatchObject({ caller: CALLER, repaid: "45640", tip: "2282", debtAfter: "168000" });
    expect(ev[3]?.tx).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("names the three endings apart from Released.why", () => {
    const logs = [
      log("Released", { borrower: A, backer: R1, amount: 1n, why: "declined" }, 1),
      log("Released", { borrower: A, backer: R1, amount: 2n, why: "expired" }, 2),
      log("Released", { borrower: A, backer: R1, amount: 3n, why: "repaid" }, 3),
    ];
    expect(decodeLoanLogs(logs, A).map((e) => e.kind)).toEqual(["declined", "refunded", "released"]);
  });

  it("orders same-block events by log index and skips logs it cannot decode", () => {
    const logs = [log("Activated", { borrower: A, debt: 1n }, 5, 2), log("Pledged", { borrower: A, backer: R1, amount: 1n, qieIn: 0n }, 5, 1), { ...FIXTURE[0]!, topics: ["0xdead"] }];
    expect(decodeLoanLogs(logs, A).map((e) => e.kind)).toEqual(["pledged", "activated"]);
  });

  it("an address with no events gives an empty list, never invented history", () => {
    expect(decodeLoanLogs(FIXTURE, "0x0000000000000000000000000000000000000001")).toEqual([]);
  });
});

describe("loanEventsToTape", () => {
  const tape = loanEventsToTape(decodeLoanLogs(FIXTURE, A));
  it("formats the real rescue amounts and labels TEAM wallets", () => {
    expect(tape[0]?.lines).toEqual(["Pledged 0.08", "by TEAM RELATIVE-QUSDC"]);
    expect(tape[0]?.stamp).toEqual({ text: "TEAM backer", tone: "sodium" });
    expect(tape[2]).toMatchObject({ kind: "rescued", highlight: true });
    expect(tape[2]?.lines).toEqual(["Rescued 0.04564", "tip 0.002282", "pressed by TEAM CALLER"]);
    expect(tape[3]?.lines).toEqual(["Released 0.032078", "to the backer"]);
  });
  it("never marks chain events as recorded and closes the file after the release", () => {
    expect(tape.every((t) => !t.recorded)).toBe(true);
    expect(tapeClosed(decodeLoanLogs(FIXTURE, A))).toBe(true);
    expect(tapeClosed(decodeLoanLogs(FIXTURE.slice(1, 4), A))).toBe(false);
  });
  it("shows the QIE in for a plain-QIE pledge", () => {
    expect(loanEventsToTape(decodeLoanLogs(FIXTURE, OTHER))[0]?.lines[0]).toBe("Pledged 0.05 (from 1 QIE)");
  });
});
