// File: web/app/api/census/route.ts
// GET /api/census (also /api/census.json via a rewrite). The one-curl recompute: curl <host>/api/census.json | jq .headline
import { NextResponse } from "next/server";
import { getCensus } from "@/lib/census";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FRESH_CACHE = "public, s-maxage=30, stale-while-revalidate=120";
// A stale snapshot must not be pinned at the CDN: the next request should try a fresh compute.
const STALE_CACHE = "no-store";

export async function GET(): Promise<Response> {
  try {
    const { census, stale, servedAt } = await getCensus();
    const headers = { "cache-control": stale ? STALE_CACHE : FRESH_CACHE };
    return NextResponse.json({ ...census, stale, servedAt: new Date(servedAt).toISOString() }, { headers });
  } catch (err) {
    console.error("census compute failed with no earlier snapshot:", (err as Error).message);
    return NextResponse.json(
      { ok: false, message: "The explorer did not answer and there is no earlier snapshot. Try again shortly." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
