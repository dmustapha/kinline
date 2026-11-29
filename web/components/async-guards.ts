// File: web/components/async-guards.ts
// Small, framework-free guards the hooks use, kept pure so vitest can prove them without a DOM.

/** A mutable flag holder; a React ref fits this shape. */
export interface Flag { current: boolean }

/**
 * Runs `fn` only when nothing else holds the flag (F-4). A second call while the first is in flight returns null at
 * once and never reaches the wallet, so a double tap cannot open two prompts or pledge twice.
 */
export async function guarded<T>(flag: Flag, fn: () => Promise<T>): Promise<T | null> {
  if (flag.current) return null;
  flag.current = true;
  try {
    return await fn();
  } finally {
    flag.current = false;
  }
}

/** Latest-response-wins gate (F-12, F-13): begin() hands out a ticket; only the newest ticket may apply its result. */
export function createLatestGate() {
  let latest = 0;
  return {
    begin(): number {
      latest += 1;
      return latest;
    },
    isCurrent(ticket: number): boolean {
      return ticket === latest;
    },
  };
}

/** Phases during which every write button stays disabled. "unconfirmed" means sent but not yet seen mined. */
const BUSY_PHASES = new Set(["checking", "signing", "mining", "unconfirmed"]);

export function txBusy(phase: string, inFlight: boolean): boolean {
  return inFlight || BUSY_PHASES.has(phase);
}

/** Polls `read` until it reports at least `min`, so a refresh after a confirmed tx does not read a lagging node (F-13). */
export async function waitUntilAtLeast(read: () => Promise<bigint>, min: bigint, tries = 8, pauseMs = 1500): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    try {
      if ((await read()) >= min) return true;
    } catch {
      // a failed read counts as "not yet"
    }
    await new Promise((r) => setTimeout(r, pauseMs));
  }
  return false;
}
