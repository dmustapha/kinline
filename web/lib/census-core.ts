// File: web/lib/census-core.ts
// Pure census logic. No network, no clock. The I/O shell (lib/census.ts) fetches events and passes them in.
// Rules: TEAM wallets are labelled (tier A); addresses funded by a TEAM address within two hops are tier B;
// everything else that used the vault is tier C (external). The count is addresses, never people. 0 stays 0.

export interface TeamWallet {
  address: string;
  role: string;
  label: string;
  fundingTx: string | null;
}

export interface BorrowEvt { borrower: string; tx: string; block: number }
export interface RepayEvt { payer: string; borrower: string; tx: string }
export interface PledgeEvt { borrower: string; backer: string; amount: string; tx: string; block: number }
export interface RescueRow { borrower: string; caller: string; repaid: string; tip: string; debtAfter: string; tx: string; block: number }
export interface ReleaseRow { borrower: string; backer: string; amount: string; why: string; tx: string; block: number }

export interface CensusInput {
  block: number;
  deployed: boolean;
  borrows: BorrowEvt[];
  repays: RepayEvt[];
  liquidations: number;
  liveDebt: Readonly<Record<string, bigint>>;
  team: readonly TeamWallet[];
  fundedByTeam: ReadonlySet<string>;
  pledges: PledgeEvt[];
  activePledges: number;
  rescues: RescueRow[];
  releases: ReleaseRow[];
}

export type Tier = "A" | "B" | "C";

export interface Participant { address: string; tier: Tier; label: string | null }

export interface Census {
  schema: "kinline.census.v1";
  block: number;
  deployed: boolean;
  headline: string;
  market: { everBorrowed: number; liveDebtNow: number; repaysTotal: number; thirdPartyRepays: number; liquidationsEver: number };
  kinline: { participants: Participant[]; pledgedBorrowers: string[]; tierA: number; tierB: number; externalCount: number; activePledges: number };
  team: TeamWallet[];
  external: string[];
  rescues: RescueRow[];
  releases: ReleaseRow[];
  state: string[];
  computedFrom: string[];
}

const lower = (a: string): string => a.toLowerCase();

export function distinct(values: readonly string[]): string[] {
  return [...new Set(values.map(lower))];
}

/** Breadth-first funding search, two hops deep. `funders(a)` returns the addresses that sent QIE to `a`. */
export async function findFundedByTeam(
  addresses: readonly string[],
  team: ReadonlySet<string>,
  funders: (address: string) => Promise<string[]>,
  maxHops = 2,
): Promise<Set<string>> {
  const funded = new Set<string>();
  for (const start of addresses.map(lower)) {
    if (team.has(start)) continue;
    let frontier = [start];
    for (let hop = 0; hop < maxHops && frontier.length > 0; hop++) {
      const next: string[] = [];
      for (const node of frontier) next.push(...(await funders(node)).map(lower));
      if (next.some((f) => team.has(f))) {
        funded.add(start);
        break;
      }
      frontier = distinct(next);
    }
  }
  return funded;
}

export function classify(address: string, team: readonly TeamWallet[], fundedByTeam: ReadonlySet<string>): Participant {
  const a = lower(address);
  const hit = team.find((w) => lower(w.address) === a);
  if (hit) return { address: a, tier: "A", label: hit.label };
  if (fundedByTeam.has(a)) return { address: a, tier: "B", label: "funded by TEAM" };
  return { address: a, tier: "C", label: null };
}

export function buildHeadline(c: { deployed: boolean; total: number; a: number; b: number; ext: number; live: number; ever: number }): string {
  const market = `On QIELend as a whole, ${c.live} addresses hold a loan right now and ${c.ever} have ever borrowed (these are the market, not Kinline users).`;
  if (!c.deployed) return `Kinline is not deployed on mainnet yet, so it has no users to count. ${market}`;
  if (c.total === 0) return `Kinline is deployed and nobody has used it yet. ${market}`;
  return `${c.total} addresses have used Kinline so far: ${c.a} are our own team wallets, ${c.b} were funded by us, and ${c.ext} are external. ${market}`;
}

export function computeCensus(input: CensusInput): Census {
  const team = new Set(input.team.map((w) => lower(w.address)));
  const ever = distinct(input.borrows.map((b) => b.borrower));
  const live = ever.filter((a) => (input.liveDebt[a] ?? 0n) > 0n);
  const thirdParty = input.repays.filter((r) => lower(r.payer) !== lower(r.borrower)).length;
  const touched = distinct([...input.pledges.flatMap((p) => [p.borrower, p.backer]), ...input.rescues.map((r) => r.borrower)]);
  const participants = touched.map((a) => classify(a, input.team, input.fundedByTeam));
  const external = participants.filter((p) => p.tier === "C").map((p) => p.address);
  const tierA = participants.filter((p) => p.tier === "A").length;
  const tierB = participants.filter((p) => p.tier === "B").length;
  const state = ["MARKET_COUNTS_ARE_NOT_KINLINE_USERS"];
  if (tierA > 0) state.push("TEAM_LABELLED");
  if (tierB > 0) state.push("FUNDED_BY_TEAM");
  if (external.length === 0) state.push("EXTERNAL_COUNT 0");
  return {
    schema: "kinline.census.v1",
    block: input.block,
    deployed: input.deployed,
    headline: buildHeadline({ deployed: input.deployed, total: participants.length, a: tierA, b: tierB, ext: external.length, live: live.length, ever: ever.length }),
    market: { everBorrowed: ever.length, liveDebtNow: live.length, repaysTotal: input.repays.length, thirdPartyRepays: thirdParty, liquidationsEver: input.liquidations },
    kinline: { participants, pledgedBorrowers: distinct(input.pledges.map((p) => p.borrower)), tierA, tierB, externalCount: external.length, activePledges: input.activePledges },
    team: [...input.team],
    external,
    rescues: input.rescues,
    releases: input.releases,
    state,
    computedFrom: [
      "Blockscout module=logs getLogs on qQUSDC (Borrow, RepayBorrow, LiquidateBorrow) and on KinVault (Pledged, Rescued, Released), toBlock pinned",
      "qQUSDC.borrowBalanceStored(address) for every distinct borrower",
      "team-wallets.json for TEAM labels; funding hops from Blockscout transaction lists",
    ],
  };
}

export function assertTeamDisjoint(census: Census): string | null {
  const team = new Set(census.team.map((w) => lower(w.address)));
  const bad = census.external.filter((a) => team.has(lower(a)));
  return bad.length === 0 ? null : `external list contains TEAM addresses: ${bad.join(", ")}`;
}
