// File: web/app/api/dust/route.ts
// POST /api/dust {"address":"<wallet address>"}  Capped gas drip for a visiting wallet: 0.03 QIE once per address, 0.30 QIE in total.
// The signer is a fresh, disclosed TEAM wallet that holds only cents (DUST_PRIVATE_KEY, server env only, never logged,
// never returned). The caps are enforced three ways: scripts/dust/drip-core.ts, the on-chain ledger, and the wallet balance itself.
// Every read the caps depend on fails closed (503), and a drip still in flight (pending nonce above latest) refuses with 409.
import { NextResponse } from "next/server";
import { createWalletClient, http, keccak256 } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { qieMainnet } from "@adapters/qie/chain";
import { publicClient } from "@/lib/chain";
import { RPC_URL } from "@/lib/config";
import { assertFeeCeiling, dripConfigFromEnv, DripSendError, handleDrip, type DripDeps } from "@/lib/dust-handler";
import { loadDripState, rememberSend } from "@/lib/dust-ledger";
import { callerKey, RateLimiter, UNKNOWN_CALLER } from "@/lib/rate-limit";
import { TEAM_WALLETS } from "@/lib/team";

export const dynamic = "force-dynamic";

const limiter = new RateLimiter(5, 60_000);
/** Callers with no address header share one bucket, so it is kept stricter than the per-caller one. */
const unknownLimiter = new RateLimiter(2, 60_000);
const KEY_FORMAT = /^0x[0-9a-fA-F]{64}$/;
/** A drip body is about 60 bytes. Anything far larger is refused before it is parsed (stress ST-DUST-2). */
const MAX_BODY_BYTES = 2_048;

async function readBody(req: Request): Promise<{ address?: unknown } | null> {
  if (Number(req.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) return null;
  const text = await req.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null ? (parsed as { address?: unknown }) : null;
  } catch {
    return null;
  }
}

/**
 * Prepares and signs locally, remembers the send in the in-instance ledger under its hash, and only then broadcasts.
 * A broadcast that throws (for example a response timeout after the node accepted it) therefore still blocks a repeat drip.
 */
function makeSend(account: PrivateKeyAccount): DripDeps["send"] {
  const wallet = createWalletClient({ account, chain: qieMainnet, transport: http(RPC_URL) });
  return async (to, amountWei, nonce) => {
    let serialized: `0x${string}`;
    try {
      const request = await wallet.prepareTransactionRequest({ to: to as `0x${string}`, value: amountWei, gas: 21_000n, ...(nonce === undefined ? {} : { nonce }) });
      assertFeeCeiling(request);
      serialized = await wallet.signTransaction(request);
    } catch (err) {
      throw err instanceof DripSendError ? err : new DripSendError(false, "could not prepare the drip");
    }
    const txHash = keccak256(serialized);
    rememberSend(to, amountWei, txHash);
    try {
      await wallet.sendRawTransaction({ serializedTransaction: serialized });
    } catch {
      throw new DripSendError(true, "broadcast outcome unknown", txHash);
    }
    return txHash;
  };
}

function buildDeps(key: `0x${string}`): DripDeps {
  const account = privateKeyToAccount(key);
  const nonceAt = (blockTag: "latest" | "pending") => publicClient.getTransactionCount({ address: account.address, blockTag });
  return {
    getBalance: (a) => publicClient.getBalance({ address: a as `0x${string}` }),
    isContract: async (a) => ((await publicClient.getCode({ address: a as `0x${string}` })) ?? "0x") !== "0x",
    loadState: () => loadDripState(account.address),
    dustBalance: () => publicClient.getBalance({ address: account.address }),
    nonces: async () => ({ latest: await nonceAt("latest"), pending: await nonceAt("pending") }),
    send: makeSend(account),
    team: TEAM_WALLETS.map((w) => w.address),
    config: dripConfigFromEnv(process.env),
  };
}

export async function POST(req: Request): Promise<Response> {
  const key = process.env.DUST_PRIVATE_KEY;
  if (!key || !KEY_FORMAT.test(key)) {
    return NextResponse.json({ ok: false, reason: "DISABLED", message: "The gas drip is not set up on this deployment. Ask the team for a few cents of QIE." }, { status: 503 });
  }
  const caller = callerKey(req.headers);
  const bucket = caller === UNKNOWN_CALLER ? unknownLimiter : limiter;
  if (!bucket.allow(caller, Date.now())) {
    return NextResponse.json({ ok: false, reason: "RATE_LIMITED", message: "Too many requests. Wait a minute and try again." }, { status: 429 });
  }
  const body = await readBody(req);
  const result = await handleDrip(buildDeps(key as `0x${string}`), body?.address);
  return NextResponse.json(result.body, { status: result.status });
}
