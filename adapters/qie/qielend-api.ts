// File: adapters/qie/qielend-api.ts
// QIELend REST client (the unsigned-transaction builder and the quote). Part of the single QIE adapter directory.
// Read-only HTTP, no key. The builder cannot dry-run dependent steps, so callers verify on chain after each step.
// If the API is down or answers with an unexpected shape, callers fall back to calldata built from ABIs (web/lib/engine/steps.ts).
import type { Address, Hex } from "viem";

export const QIELEND_API_URL = "https://api.qielend.qie.digital";

export interface QuoteScenario {
  pctOfMax: number;
  borrowQUSDC: string;
  healthFactor: number;
  liquidationPriceQIEUsd: number;
}

export interface Quote {
  block: number;
  qieUsd: number;
  oracleFeedAgeSeconds: number;
  oracleStale: boolean;
  collateralFactorQIE: number;
  maxBorrowableQUSDC: string;
  maxBorrowableQUSDCRaw: bigint;
  qusdcPoolAvailable: string;
  scenarios: QuoteScenario[];
  warnings: string[];
}

export interface BuilderStep {
  index: number;
  id: string;
  description: string;
  to: Address;
  data: Hex;
  value: bigint;
  simulationStatus: string;
}

export interface BuilderPlan {
  ready: boolean;
  blockers: string[];
  steps: BuilderStep[];
}

export class QielendApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QielendApiError";
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getJson(path: string, baseUrl: string): Promise<Json> {
  const res = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(15_000), headers: { accept: "application/json" } });
  if (!res.ok) throw new QielendApiError(`QIELend API answered HTTP ${res.status}`);
  const body: unknown = await res.json();
  if (!isObject(body)) throw new QielendApiError("QIELend API answered with a non-object body");
  return body;
}

function num(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new QielendApiError(`missing number: ${field}`);
  return value;
}

function str(value: unknown, field: string): string {
  if (typeof value !== "string") throw new QielendApiError(`missing string: ${field}`);
  return value;
}

export function parseQuote(body: Json): Quote {
  const prices = body.prices;
  if (!isObject(prices)) throw new QielendApiError("missing prices");
  const scenariosRaw = Array.isArray(body.scenarios) ? body.scenarios : [];
  const scenarios = scenariosRaw.filter(isObject).map((s) => ({
    pctOfMax: num(s.pctOfMax, "pctOfMax"),
    borrowQUSDC: str(s.borrowQUSDC, "borrowQUSDC"),
    healthFactor: num(s.healthFactor, "healthFactor"),
    liquidationPriceQIEUsd: num(s.liquidationPriceQIEUsd, "liquidationPriceQIEUsd"),
  }));
  return {
    block: num(body.block, "block"),
    qieUsd: num(prices.qieUsd, "prices.qieUsd"),
    oracleFeedAgeSeconds: num(prices.oracleFeedAgeSeconds, "prices.oracleFeedAgeSeconds"),
    oracleStale: prices.oracleStale === true,
    collateralFactorQIE: num(body.collateralFactorQIE, "collateralFactorQIE"),
    maxBorrowableQUSDC: str(body.maxBorrowableQUSDC, "maxBorrowableQUSDC"),
    maxBorrowableQUSDCRaw: BigInt(str(body.maxBorrowableQUSDCRaw, "maxBorrowableQUSDCRaw")),
    qusdcPoolAvailable: str(body.qusdcPoolAvailable, "qusdcPoolAvailable"),
    scenarios,
    warnings: Array.isArray(body.warnings) ? body.warnings.filter((w): w is string => typeof w === "string") : [],
  };
}

export function parsePlan(body: Json): BuilderPlan {
  const stepsRaw = Array.isArray(body.steps) ? body.steps : [];
  const steps = stepsRaw.filter(isObject).map((s) => {
    const tx = s.tx;
    if (!isObject(tx)) throw new QielendApiError("step without tx");
    const sim = isObject(s.simulation) ? s.simulation : {};
    return {
      index: num(s.index, "index"),
      id: str(s.id, "id"),
      description: str(s.description, "description"),
      to: str(tx.to, "tx.to") as Address,
      data: str(tx.data, "tx.data") as Hex,
      value: BigInt(str(tx.value, "tx.value")),
      simulationStatus: typeof sim.status === "string" ? sim.status : "unknown",
    };
  });
  return {
    ready: body.ready === true,
    blockers: Array.isArray(body.blockers) ? body.blockers.filter((b): b is string => typeof b === "string") : [],
    steps,
  };
}

export async function fetchQuote(supplyQie: string, borrowQusdc: string, baseUrl = QIELEND_API_URL): Promise<Quote> {
  const qs = `supplyQie=${encodeURIComponent(supplyQie)}&borrowQusdc=${encodeURIComponent(borrowQusdc)}`;
  return parseQuote(await getJson(`/quote?${qs}`, baseUrl));
}

export async function fetchSupplyAndBorrow(
  address: Address,
  supplyQie: string,
  borrowQusdc: string,
  baseUrl = QIELEND_API_URL,
): Promise<BuilderPlan> {
  const qs = `address=${address}&supplyQie=${encodeURIComponent(supplyQie)}&borrowQusdc=${encodeURIComponent(borrowQusdc)}`;
  return parsePlan(await getJson(`/tx/supply-and-borrow?${qs}`, baseUrl));
}
