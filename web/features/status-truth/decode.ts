// File: web/features/status-truth/decode.ts
// Chain-side reading of one receipt: did QIELend itself say it failed? Pure over a list of logs.
import { decodeEventLog, type Hex } from "viem";
import { failureAbi } from "../../lib/abis";
import { qTokenAbi } from "@shared/kinvault-abi";
import { OFFICIAL } from "@adapters/qie/chain";
import { readFailure, type FailureReading } from "./codes";

export interface ReceiptLike {
  status: "success" | "reverted";
  logs: ReadonlyArray<{ address: string; data: Hex; topics: readonly Hex[] }>;
}

export interface ChainReading {
  receiptStatus: "success" | "reverted";
  failure: FailureReading | null;
  borrowEventSeen: boolean;
  verdict: "WORKED" | "FAILED_QUIETLY" | "REVERTED" | "UNCLEAR";
  sentence: string;
}

export function readReceipt(receipt: ReceiptLike): ChainReading {
  let failure: FailureReading | null = null;
  let borrowEventSeen = false;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== OFFICIAL.qQUSDC.toLowerCase()) continue;
    try {
      const e = decodeEventLog({ abi: failureAbi, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
      if (e.eventName === "Failure") {
        const a = e.args as unknown as { code: bigint; info: bigint; detail: bigint };
        failure = readFailure(Number(a.code), Number(a.info), Number(a.detail));
      }
      continue;
    } catch {
      // not a Failure event, try the market events
    }
    try {
      const e = decodeEventLog({ abi: qTokenAbi, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
      if (e.eventName === "Borrow") borrowEventSeen = true;
    } catch {
      // unrelated log
    }
  }
  if (receipt.status === "reverted") {
    return { receiptStatus: "reverted", failure, borrowEventSeen, verdict: "REVERTED", sentence: "The transaction reverted. Nothing happened." };
  }
  if (failure && failure.error !== 0) {
    return { receiptStatus: "success", failure, borrowEventSeen, verdict: "FAILED_QUIETLY", sentence: failure.plain };
  }
  if (borrowEventSeen) {
    return { receiptStatus: "success", failure: null, borrowEventSeen, verdict: "WORKED", sentence: "QIELend emitted a Borrow event and no failure. The loan exists." };
  }
  return { receiptStatus: "success", failure: null, borrowEventSeen, verdict: "UNCLEAR", sentence: "The transaction mined and QIELend reported no failure, but it is not a borrow." };
}

/** The wallet tool said "success" (any casing) while the chain says the call failed quietly or reverted. */
export function toolDisagrees(txStatus: string | null, verdict: ChainReading["verdict"]): boolean {
  return txStatus?.trim().toLowerCase() === "success" && (verdict === "FAILED_QUIETLY" || verdict === "REVERTED");
}
