// File: scripts/census.mjs
// Census recompute from the command line. Uses the very same code as the /census page and /api/census.json
// (web/lib/census.ts), so the page and the script cannot disagree. Read-only: no key, no transaction.
//
// Run:  pnpm census                          prints the census JSON and writes evidence/census.json
//       pnpm census -- --assert-team-disjoint   exits 1 if any external address is a TEAM address
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getCensus } from "../web/lib/census.ts";
import { assertTeamDisjoint } from "../web/lib/census-core.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "evidence", "census.json");

const { census, stale } = await getCensus();
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({ ...census, stale }, null, 2)}\n`);
console.log(JSON.stringify({ ...census, stale }, null, 2));
console.error(`EXTERNAL_COUNT ${census.kinline.externalCount}`);
for (const token of census.state) console.error(token);

if (process.argv.includes("--assert-team-disjoint")) {
  const problem = assertTeamDisjoint(census);
  if (problem) {
    console.error(`FAIL ${problem}`);
    process.exit(1);
  }
  console.error("PASS team-disjoint");
}
