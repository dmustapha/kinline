// File: web/app/api/health/route.ts
// GET /api/health  Build info, vault address and RPC reachability. No secrets. 503 with ok false when the RPC is unreachable.
import { NextResponse } from "next/server";
import { publicClient } from "@/lib/chain";
import { KIN_VAULT } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const started = Date.now();
  const block = await publicClient.getBlockNumber().then((b) => b.toString()).catch(() => null);
  const reachable = block !== null;
  return NextResponse.json(
    {
      ok: reachable,
      build: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
      vault: KIN_VAULT,
      rpc: { reachable, block, ms: Date.now() - started },
      dustConfigured: Boolean(process.env.DUST_PRIVATE_KEY),
    },
    { status: reachable ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
