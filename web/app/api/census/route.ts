// File: web/app/api/census/route.ts
// GET /api/census (also /api/census.json via a rewrite). The one-curl recompute: curl <host>/api/census.json | jq .headline
import { NextResponse } from "next/server";
import { getCensus } from "@/lib/census";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(): Promise<Response> {
  try {
    const { census, stale, servedAt } = await getCensus();
    return NextResponse.json({ ...census, stale, servedAt: new Date(servedAt).toISOString() }, { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=120" } });
  } catch (err) {
    return NextResponse.json({ ok: false, message: "The explorer did not answer and there is no earlier snapshot. Try again shortly.", detail: (err as Error).message }, { status: 503 });
  }
}
