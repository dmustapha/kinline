// File: web/features/status-truth/Page.tsx
import { StatusTruthPanel } from "./Panel";

export default async function StatusTruthPage({ searchParams }: { searchParams: Promise<{ tx?: string }> }) {
  const { tx } = await searchParams;
  return <StatusTruthPanel initialTx={tx && /^0x[0-9a-fA-F]{64}$/.test(tx) ? tx : ""} />;
}
