// File: web/lib/errors.ts
// Turns any thrown value into plain-language copy. Every KinVault error has a sentence; jargon stays out of the surface.
// The raw reason is kept in `detail` so the page can show it behind a "Technical details" disclosure.
import { BaseError, decodeErrorResult, type Hex } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { formatHealth, formatUsdc } from "./format";

export interface FriendlyError {
  title: string;
  body: string;
  detail: string;
  name: string;
}

type Args = readonly unknown[] | undefined;

/** Rule numbers read from the vault (F-18). Each falls back to today's immutable when the read is not in yet. */
export interface CopyRules { minPledge?: string; trigger?: string }

export function copyFor(name: string, args: Args, rules: CopyRules = {}): { title: string; body: string } {
  const a0 = args?.[0];
  switch (name) {
    case "NoDebt":
      return { title: "No loan found", body: "This address has no loan on QIELend right now." };
    case "NotPending":
      return { title: "Nothing to activate or decline", body: "Nothing is waiting to be activated for this address." };
    case "NotActive":
      return { title: "Pledge not active", body: "This pledge is not active yet." };
    case "OverCap":
      return {
        title: "Above the limit",
        body: `That is more than this borrower's limit of ${typeof a0 === "bigint" ? formatUsdc(a0) : "the cap"} QUSDC for now.`,
      };
    case "BelowMin":
      return { title: "Too small", body: `The smallest pledge is ${rules.minPledge ?? "0.05"} QUSDC.` };
    case "WrongBacker":
      return { title: "Already backed", body: "Another person already backs this borrower." };
    case "Healthy":
      return {
        title: "Loan is healthy",
        body: `This loan is healthy (${typeof a0 === "bigint" ? formatHealth(a0) : "above the line"}). A rescue is only allowed below ${rules.trigger ?? "1.25"}.`,
      };
    case "Cooldown":
      // The chain checks the cooldown before health (PD-6), so a second press right after a rescue lands here, not on Healthy.
      return { title: "Too soon", body: "A rescue just happened. Try again in about an hour." };
    case "RepayFailed":
      return {
        title: "QIELend refused",
        body: `QIELend refused the repayment (code ${typeof a0 === "bigint" ? a0.toString() : "unknown"}). Nothing was spent.`,
      };
    case "NotReleasable":
      return { title: "Loan not repaid", body: "The loan is not fully repaid yet." };
    case "NotExpired":
      return { title: "Not expired", body: "This pledge has not expired yet." };
    case "FeedStaleUncorroborated":
      return {
        title: "Price not trusted",
        body: "The price feed is old and the market does not confirm it. Nothing was spent.",
      };
    case "BadFeed":
      return { title: "Bad price reading", body: "The price feed gave an invalid reading. Nothing was spent." };
    case "PoolDisagrees":
      return { title: "Prices disagree", body: "The market price and the oracle price disagree right now, so a QIE pledge is refused. Nothing was taken. Pledge dollars instead, or try again later." };
    case "BadPool":
      return { title: "No market price", body: "The market has no price right now. Nothing was spent." };
    case "NoCollateral":
      return { title: "No collateral", body: "This address is not using QIE as collateral on QIELend." };
    case "ZeroAmount":
      return { title: "Nothing to do", body: "The amount is zero, so there is nothing to send." };
    case "TransferFailed":
      return { title: "Transfer refused", body: "The dollar token refused the transfer. Check your balance and approval." };
    case "Reentrant":
      return { title: "Try again", body: "The call was blocked by a safety lock. Nothing was spent. Try again." };
    case "TipTooHigh":
    case "BadParams":
      return { title: "Setup error", body: "The contract was set up with invalid numbers. Nothing was spent." };
    default:
      return { title: "Something went wrong", body: "The call did not go through. Nothing was spent." };
  }
}

const ROUTER_FLOOR = "INSUFFICIENT_OUTPUT_AMOUNT";

function collectReason(err: unknown): string {
  if (err instanceof BaseError) {
    const parts: string[] = [err.shortMessage];
    const cause = err.walk();
    if (cause !== err && cause instanceof Error) parts.push(cause.message);
    return parts.join(" | ");
  }
  return err instanceof Error ? err.message : String(err);
}

function findRevertData(err: unknown): Hex | null {
  let cursor: unknown = err;
  for (let depth = 0; depth < 8 && cursor; depth++) {
    const data = (cursor as { data?: unknown }).data;
    if (typeof data === "string" && /^0x[0-9a-fA-F]{8,}$/.test(data)) return data as Hex;
    const nested = (data as { data?: unknown } | undefined)?.data;
    if (typeof nested === "string" && /^0x[0-9a-fA-F]{8,}$/.test(nested)) return nested as Hex;
    cursor = (cursor as { cause?: unknown }).cause;
  }
  return null;
}

/** Raised by useTx when a receipt says the transaction was mined but reverted. Gas was spent; nothing else changed. */
export const MINED_REVERTED = "The transaction was mined but did not go through.";

const SENT_UNCONFIRMED: Omit<FriendlyError, "detail"> = {
  name: "SentUnconfirmed",
  title: "Sent, not confirmed yet",
  body: "Sent, but the network has not confirmed it yet. Do not press again. Check the transaction on the explorer.",
};

/** Failures that happen AFTER the wallet broadcast: the transaction exists, so "Nothing was spent" would be false (F-5). */
function afterSendProblem(err: unknown, detail: string): Omit<FriendlyError, "detail"> | null {
  const name = (err as { name?: string } | null)?.name;
  if (name === "WaitForTransactionReceiptTimeoutError" || /timed out while waiting for transaction/i.test(detail)) return SENT_UNCONFIRMED;
  if (detail.includes(MINED_REVERTED)) return { name: "MinedReverted", title: "Mined, but reverted", body: "It was mined but reverted; only gas was spent. Nothing else changed." };
  return null;
}

/** Only these wallet problems are fixed by adding the network by hand, so only these get that link (F-25). */
export function needsManualAdd(name: string | null | undefined): boolean {
  return name === "WrongChain" || name === "AddChainUnsupported";
}

const MANUAL_ADD = "Add QIE Mainnet by hand: the card on the Proof page lists the five values. Then press Connect again.";

/** Wallet-side failures (wrong chain, no add-chain support, a prompt already open) in plain words. */
function walletProblem(err: unknown, detail: string): Omit<FriendlyError, "detail"> | null {
  const code = (err as { code?: number | string } | null)?.code;
  if (code === "WRONG_CHAIN" || /ChainMismatch|does not match the target chain/i.test(detail)) return { name: "WrongChain", title: "Wrong network", body: `Your wallet is not on QIE Mainnet. ${MANUAL_ADD}` };
  if (code === -32002) return { name: "RequestPending", title: "Wallet is waiting", body: "A request is already open in your wallet. Open the wallet and answer it, then try again." };
  if (code === -32601 || code === 4200 || /wallet_addEthereumChain|unsupported method|method .{0,40}not (supported|found)/i.test(detail)) {
    return { name: "AddChainUnsupported", title: "Wallet cannot add the network", body: `Your wallet cannot add the network for you. ${MANUAL_ADD}` };
  }
  return null;
}

export function explainError(err: unknown, rules: CopyRules = {}): FriendlyError {
  const detail = collectReason(err);
  const code = (err as { code?: number } | null)?.code;
  if (code === 4001 || /user (rejected|denied)/i.test(detail)) {
    return { name: "UserRejected", title: "You cancelled", body: "Nothing was sent. You can try again whenever you are ready.", detail };
  }
  if (detail.includes(ROUTER_FLOOR)) {
    return { name: "RouterFloor", title: "Price moved", body: "The market price moved. The swap was refused and nothing was taken.", detail };
  }
  const wallet = walletProblem(err, detail);
  if (wallet) return { ...wallet, detail };
  const sent = afterSendProblem(err, detail);
  if (sent) return { ...sent, detail };
  if (/insufficient funds/i.test(detail)) {
    return { name: "InsufficientFunds", title: "Not enough QIE", body: "Your wallet does not hold enough QIE for this and the gas. Nothing was sent. On the Demo page, the judge-try card can send a little QIE for gas once.", detail };
  }
  const data = findRevertData(err);
  if (data) {
    try {
      const decoded = decodeErrorResult({ abi: kinVaultAbi, data });
      return { name: decoded.errorName, ...copyFor(decoded.errorName, decoded.args, rules), detail };
    } catch {
      // fall through to the generic copy
    }
  }
  const named = /(NoDebt|NotPending|NotActive|OverCap|BelowMin|WrongBacker|Healthy|Cooldown|RepayFailed|NotReleasable|NotExpired|FeedStaleUncorroborated|BadFeed|BadPool|PoolDisagrees|NoCollateral|ZeroAmount|TransferFailed)/.exec(detail);
  if (named?.[1]) return { name: named[1], ...copyFor(named[1], undefined, rules), detail };
  if (/fetch|network|timeout|ECONN/i.test(detail)) {
    return { name: "Network", title: "Cannot reach QIE", body: "The network did not answer. Check your connection and try again. Nothing was spent.", detail };
  }
  return { name: "Unknown", ...copyFor("Unknown", undefined), detail };
}
