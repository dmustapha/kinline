// File: adapters/qie/blockscout.ts
// Blockscout v7 "module=logs" client. The RPC caps eth_getLogs at 10,000 blocks, so history reads go through here.
// Read-only, no key. Pages by block window when a response is full, de-duplicates by tx hash plus log index.
import { QIE_EXPLORER_URL } from "./chain";

export interface RawLog {
  address: string;
  topics: (string | null)[];
  data: string;
  blockNumber: string; // hex
  transactionHash: string;
  logIndex: string; // hex
  timeStamp: string; // hex
}

interface LogsResponse {
  status?: string;
  message: string;
  result: RawLog[] | string;
}

export interface GetLogsParams {
  address: string;
  topic0: string;
  fromBlock?: number;
  toBlock: number;
}

const PAGE_SIZE = 1000;

async function fetchWindow(p: GetLogsParams, from: number): Promise<RawLog[]> {
  const url =
    `${QIE_EXPLORER_URL}/api?module=logs&action=getLogs&fromBlock=${from}&toBlock=${p.toBlock}` +
    `&address=${p.address}&topic0=${p.topic0}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (res.ok) {
      const body = (await res.json()) as LogsResponse;
      if (Array.isArray(body.result)) return body.result;
      if (body.message === "No logs found") return [];
    }
    await new Promise((r) => setTimeout(r, attempt * 1500));
  }
  throw new Error(`blockscout getLogs failed after 3 attempts for ${p.address}`);
}

export async function getLogs(p: GetLogsParams): Promise<RawLog[]> {
  const seen = new Map<string, RawLog>();
  let from = p.fromBlock ?? 0;
  for (;;) {
    const page = await fetchWindow(p, from);
    for (const log of page) seen.set(`${log.transactionHash}:${log.logIndex}`, log);
    if (page.length < PAGE_SIZE) break;
    const last = Number(BigInt(page[page.length - 1]?.blockNumber ?? "0x0"));
    if (last <= from) break; // cannot advance, stop rather than loop forever
    from = last;
  }
  return [...seen.values()];
}

/** One 32-byte word of the data field read as an address (Compound events carry borrower and payer un-indexed). */
export function wordAsAddress(data: string, wordIndex: number): string {
  const start = 2 + wordIndex * 64;
  return `0x${data.slice(start + 24, start + 64)}`.toLowerCase();
}
