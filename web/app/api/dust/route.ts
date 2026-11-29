// File: web/app/api/dust/route.ts
// POST /api/dust {"address":"<wallet address>"}  Capped gas drip for a visiting wallet: 0.03 QIE once per address, 0.30 QIE in total.
// The signer is a fresh, disclosed TEAM wallet that holds only cents (DUST_PRIVATE_KEY, server env only, never logged,
// never returned). The caps are enforced three ways: scripts/dust/drip-core.ts, the on-chain ledger, and the wallet balance itself.
import { NextResponse } from "next/server";
import { createWalletClient, http, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { DEFAULT_DRIP_CONFIG, type DripConfig } from "../../../../scripts/dust/drip-core";
import { qieMainnet } from "@adapters/qie/chain";
import { publicClient } from "@/lib/chain";
import { RPC_URL } from "@/lib/config";
import { handleDrip, type DripDeps } from "@/lib/dust-handler";
import { loadDripState, rememberSend } from "@/lib/dust-ledger";
import { RateLimiter } from "@/lib/rate-limit";
import { TEAM_WALLETS } from "@/lib/team";

export const dynamic = "force-dynamic";

const limiter = new RateLimiter(5, 60_000);
const KEY_FORMAT = /^0x[0-9a-fA-F]{64}$/;

function dripConfig(): DripConfig {
  const total = process.env.DRIP_TOTAL_CAP_QIE;
  return {
    ...DEFAULT_DRIP_CONFIG,
    enabled: process.env.DRIP_ENABLED !== "false",
    totalCapWei: total && /^\d+(\.\d+)?$/.test(total) ? parseEther(total) : DEFAULT_DRIP_CONFIG.totalCapWei,
  };
}

function buildDeps(key: `0x${string}`): DripDeps {
  const account = privateKeyToAccount(key);
  const wallet = createWalletClient({ account, chain: qieMainnet, transport: http(RPC_URL) });
  return {
    getBalance: (a) => publicClient.getBalance({ address: a as `0x${string}` }),
    isContract: async (a) => ((await publicClient.getCode({ address: a as `0x${string}` })) ?? "0x") !== "0x",
    loadState: () => loadDripState(account.address),
    dustBalance: () => publicClient.getBalance({ address: account.address }),
    send: async (to, amountWei) => {
      const hash = await wallet.sendTransaction({ to: to as `0x${string}`, value: amountWei, gas: 21_000n });
      rememberSend(to, amountWei);
      return hash;
    },
    team: TEAM_WALLETS.map((w) => w.address),
    config: dripConfig(),
  };
}

export async function POST(req: Request): Promise<Response> {
  const key = process.env.DUST_PRIVATE_KEY;
  if (!key || !KEY_FORMAT.test(key)) {
    return NextResponse.json({ ok: false, reason: "DISABLED", message: "The gas drip is not set up on this deployment. Ask the team for a few cents of QIE." }, { status: 503 });
  }
  const caller = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!limiter.allow(caller, Date.now())) {
    return NextResponse.json({ ok: false, reason: "RATE_LIMITED", message: "Too many requests. Wait a minute and try again." }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as { address?: unknown } | null;
  const result = await handleDrip(buildDeps(key as `0x${string}`), body?.address);
  return NextResponse.json(result.body, { status: result.status });
}
