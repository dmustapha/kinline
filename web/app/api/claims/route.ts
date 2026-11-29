// File: web/app/api/claims/route.ts
// GET /api/claims  The committed claims snapshot with each recompute command. Regenerate with `pnpm verify-claims`.
import { NextResponse } from "next/server";
import { CLAIMS } from "@/lib/claims";

export const dynamic = "force-static";

export function GET(): Response {
  return NextResponse.json({ ...CLAIMS, source: "evidence/claims.json (committed, pinned block)" });
}
